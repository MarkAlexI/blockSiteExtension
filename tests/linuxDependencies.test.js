import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {selectAptMirrors,sourceForMirror,parsePlaywrightDependencies,installLinuxDependencies,runProcess,networkBudgets}
  from '../e2e/install-linux-dependencies.mjs';

const mirrors=['http://us-west-2.ec2.archive.ubuntu.com/ubuntu/','https://archive.ubuntu.com/ubuntu/'];
const source=`Types: deb
URIs: mirror+file:/etc/apt/apt-mirrors.txt
Suites: noble noble-updates noble-backports
Components: main restricted universe multiverse
Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg

Types: deb
URIs: mirror+file:/etc/apt/apt-mirrors.txt
Suites: noble-security
Components: main restricted universe multiverse
Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg
`;
const missing={code:1,stdout:'Missing system dependencies (2):\n  fonts-unifont\n  libgbm1\n'};
const complete={code:0,stdout:'All system dependencies are installed.\n'};

test('APT mirror selection retains image priority and chooses bounded complete-attempt fallbacks',()=>{
  assert.deepEqual(selectAptMirrors('# image\nhttps://security.ubuntu.com/ubuntu/\tpriority:3\n'+
    mirrors[1]+'\tpriority:2\n'+mirrors[0]+'\tpriority:1\n'),mirrors);
  assert.deepEqual(selectAptMirrors(mirrors.map(uri=>uri+'\tpriority:1').join('\n')),mirrors);
  for(const value of ['',mirrors[0],mirrors[0]+'\n'+mirrors[0],
    'file:/etc/apt/sources.list\n'+mirrors[0],mirrors[0]+'\tpriority:no\n'+mirrors[1],
    'https://user:secret@archive.ubuntu.com/ubuntu/\n'+mirrors[0]])assert.throws(()=>selectAptMirrors(value));
});
test('per-attempt Ubuntu source changes only URIs and retains all suites components and signing keys',()=>{
  const expected=source.replaceAll('mirror+file:/etc/apt/apt-mirrors.txt',mirrors[1]);
  assert.equal(sourceForMirror(source,mirrors[1]),expected);
  for(const value of [source.replaceAll('Signed-By:','Missing-Key:'),source+'Trusted: yes\n',source.replaceAll('URIs:','Missing-URI:')])
    assert.throws(()=>sourceForMirror(value,mirrors[1]));
});
test('Playwright missing-package protocol is complete and rejects errors shell syntax options and removals',()=>{
  assert.deepEqual(parsePlaywrightDependencies(missing),['fonts-unifont','libgbm1']);
  assert.deepEqual(parsePlaywrightDependencies(complete),[]);
  const bad=[{code:100,stdout:missing.stdout},{code:1,stdout:'E: repository failed'},
    {code:0,stdout:missing.stdout},{code:1,stdout:missing.stdout.replace('(2)','(3)')},
    {code:1,stdout:'Missing system dependencies (1):\n  --allow-unauthenticated'},
    {code:1,stdout:'Missing system dependencies (1):\n  package-'},
    {code:1,stdout:'Missing system dependencies (1):\n  pkg;echo secret'},
    {code:1,stdout:'Missing system dependencies (1):\n  $(command)'},
    {code:1,stdout:'Missing system dependencies (2):\n  libgbm1\n  libgbm1'}];
  for(const value of bad)assert.throws(()=>parsePlaywrightDependencies(value));
});

async function setup(options={}) {
  const root=await mkdtemp(path.join(tmpdir(),'bd-apt-test-')),calls=[];let installed=false,clock=0;
  const run=async(command,args,settings={})=>{
    const call={command,args,settings};calls.push(call);
    assert.equal(command,'sudo');assert.equal(args[0],'env');assert.ok(args[1].startsWith('APT_CONFIG='));
    const config=args[1].slice('APT_CONFIG='.length),first=config.includes('mirror-0');call.mirror=first?0:1;
    const apt=args.indexOf('apt-get');
    if(apt===-1)return options.simulationFailure?{code:100,stdout:'repository unreadable'}:
      options.postconditionFailure&&installed?missing:installed?complete:missing;
    call.operation=args[apt+1];call.download=args.includes('--download-only');call.install=args.includes('--no-download');
    if(options.fail?.(call))return {code:options.failureCode??124};
    if(call.download){clock+=options.downloadElapsedMs||0;return {code:0};}
    if(call.install)installed=true;
    return {code:0};
  };
  return {root,calls,async execute(){return installLinuxDependencies({group:options.group||'upgrade',mirrors,source,root,
    playwrightCli:'/pinned/playwright/cli.js',run,now:()=>clock,log:()=>{}});},close:()=>rm(root,{recursive:true,force:true})};
}
test('all payloads including recommended PulseAudio dependencies precede offline installation and final Playwright check',async()=>{
  const f=await setup();try{
    const result=await f.execute();assert.equal(result.mirror,mirrors[0]);
    const apt=f.calls.filter(call=>call.operation),downloads=apt.filter(call=>call.download),installs=apt.filter(call=>call.install);
    assert.equal(downloads.length,2);assert.equal(installs.length,2);
    assert.ok(apt.indexOf(downloads.at(-1))<apt.indexOf(installs[0]));
    for(const pkg of ['openbox','x11-utils','xdotool','xclip','fonts-unifont','libgbm1'])assert.ok(downloads[0].args.includes(pkg));
    assert.ok(downloads[0].args.includes('--no-install-recommends'));
    assert.ok(downloads[1].args.includes('pulseaudio'));assert.ok(!downloads[1].args.includes('--no-install-recommends'));
    assert.ok(downloads.every(call=>call.args.includes('timeout')&&call.args.includes('--kill-after=5s')));
    assert.ok(installs.every(call=>!call.args.includes('timeout')&&call.args.includes('--no-remove')));
    assert.equal(f.calls.filter(call=>!call.operation).length,2);
    const config=await readFile(path.join(f.root,'mirror-0/final.conf'),'utf8');
    assert.match(config,/APT::Update::Error-Mode "any"/);assert.match(config,/Acquire::Languages "none"/);
    assert.match(config,/Dir::Etc::sourceparts/);assert.match(config,/Dir::State::lists/);assert.match(config,/Dir::Cache::archives/);
    assert.ok(!/AllowUnauthenticated|AllowInsecure|Trusted/.test(config));
  }finally{await f.close();}
});
test('a progressing download timeout abandons that complete mirror attempt before any install',async()=>{
  const f=await setup({fail:call=>call.mirror===0&&call.download});try{
    const result=await f.execute();assert.equal(result.mirror,mirrors[1]);assert.equal(result.attempts.length,2);
    assert.ok(!f.calls.some(call=>call.mirror===0&&call.install));assert.ok(f.calls.some(call=>call.mirror===1&&call.install));
    const old=await readFile(path.join(f.root,'mirror-0/ubuntu.sources'),'utf8'),next=await readFile(path.join(f.root,'mirror-1/ubuntu.sources'),'utf8');
    assert.ok(old.includes(mirrors[0])&&!old.includes(mirrors[1]));assert.ok(next.includes(mirrors[1])&&!next.includes(mirrors[0]));
    for(const [index,other] of [[0,1],[1,0]]){
      const config=await readFile(path.join(f.root,`mirror-${index}/final.conf`),'utf8');
      assert.ok(config.includes(path.join(f.root,`mirror-${index}/lists`)));
      assert.ok(config.includes(path.join(f.root,`mirror-${index}/archives`)));
      assert.ok(!config.includes(`mirror-${other}/`));
    }
  }finally{await f.close();}
});
test('index failure switches mirrors while failed downloads on both mirrors never reach dpkg',async()=>{
  const first=await setup({fail:call=>call.mirror===0&&call.operation==='update',failureCode:100});try{
    assert.equal((await first.execute()).mirror,mirrors[1]);
    assert.ok(!first.calls.some(call=>call.mirror===0&&!call.operation));
  }finally{await first.close();}
  const both=await setup({fail:call=>call.download,failureCode:100});try{
    await assert.rejects(both.execute(),/no offline install started/);assert.ok(!both.calls.some(call=>call.install));
  }finally{await both.close();}
});
test('PulseAudio and base downloads share one transfer budget rather than restarting it per command',async()=>{
  const f=await setup({downloadElapsedMs:60000});try{
    await f.execute();const downloads=f.calls.filter(call=>call.download);
    assert.ok(downloads[0].args.includes(`${networkBudgets.downloadSeconds}s`));assert.ok(downloads[1].args.includes('40s'));
  }finally{await f.close();}
});
test('an offline install failure or failed final dependency check is terminal and never retries dpkg on another mirror',async()=>{
  for(const options of [{fail:call=>call.install,failureCode:100},{postconditionFailure:true},{simulationFailure:true}]){
    const f=await setup(options);try{
      await assert.rejects(f.execute());assert.ok(f.calls.every(call=>call.mirror===0));
    }finally{await f.close();}
  }
});
test('non-audio groups retain desktop dependencies without installing PulseAudio',async()=>{
  for(const group of ['lifecycle','overdue']){
    const f=await setup({group});try{await f.execute();assert.ok(!f.calls.some(call=>call.args.includes('pulseaudio')));
      assert.equal(f.calls.filter(call=>call.download).length,1);assert.equal(f.calls.filter(call=>call.install).length,1);
    }finally{await f.close();}
  }
});
test('network retains the core native desktop and audio dependency batches',async()=>{
  const f=await setup({group:'network'});try{
    await f.execute();
    const downloads=f.calls.filter(call=>call.download),installs=f.calls.filter(call=>call.install);
    assert.equal(downloads.length,2);assert.equal(installs.length,2);
    for(const pkg of ['openbox','x11-utils','xdotool','xclip'])assert.ok(downloads[0].args.includes(pkg));
    assert.ok(downloads[1].args.includes('pulseaudio'));assert.ok(installs[1].args.includes('pulseaudio'));
  }finally{await f.close();}
});
test('GNU timeout actually stops a child that keeps making progress',{skip:process.platform!=='linux'},async()=>{
  const start=Date.now();
  const result=await runProcess('timeout',['--signal=TERM','--kill-after=1s','1s',process.execPath,'-e',
    'process.stdout.write("progress\\n");setInterval(()=>process.stdout.write("progress\\n"),10)'],{capture:true});
  assert.equal(result.code,124);assert.match(result.stdout,/progress/);assert.ok(Date.now()-start<10000);
});

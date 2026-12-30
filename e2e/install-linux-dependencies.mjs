import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { linuxTestGroups, linuxAudioGroups } from './spec-groups.mjs';

export const networkBudgets = Object.freeze({ updateSeconds: 40, downloadSeconds: 100, mirrors: 2 });
const desktop = ['openbox', 'x11-utils', 'xdotool', 'xclip'];
const packageName = /^[a-z0-9](?:[a-z0-9+.-]*[a-z0-9])?(?::[a-z0-9]+)?$/;

export function selectAptMirrors(text) {
  const rows = text.split('\n').map((line,index) => {
    const value=line.trim(); if(!value || value.startsWith('#'))return null;
    const [uri,...metadata]=value.split(/\s+/),url=new URL(uri);
    assert.ok(['http:','https:'].includes(url.protocol));assert.equal(url.username,'');assert.equal(url.password,'');
    assert.ok(url.pathname.endsWith('/ubuntu/'));assert.equal(url.search,'');assert.equal(url.hash,'');
    const priority=metadata.find(value=>value.startsWith('priority:'))?.slice(9);
    assert.ok(priority===undefined || /^\d+$/.test(priority));
    return {uri,priority:priority===undefined?Number.MAX_SAFE_INTEGER:Number(priority),index};
  }).filter(Boolean).sort((a,b)=>a.priority-b.priority||a.index-b.index);
  const unique=[...new Set(rows.map(row=>row.uri))];assert.ok(unique.length>=2,'runner must provide a fallback mirror');
  return unique.slice(0,networkBudgets.mirrors);
}

export function sourceForMirror(source,mirror) {
  const stanzas=source.split(/\n\s*\n/).filter(block=>/^Types:/m.test(block));
  assert.ok(stanzas.length);assert.ok(stanzas.every(block=>/^Signed-By:\s*\S+/m.test(block)),'retain explicit archive signing keys');
  assert.ok(!/^Trusted:\s*(yes|true)\s*$/mi.test(source));
  let replaced=0;
  const result=source.replace(/^URIs:[^\n]*$/gm,()=>{replaced++;return `URIs: ${mirror}`;});
  assert.equal(replaced,stanzas.length,'one URI field per Ubuntu source stanza');
  return result;
}

// Playwright 1.62.1 simulates APT and exits 1 when it finds missing packages.
// Parse only its complete report; never execute output as shell commands.
export function parsePlaywrightDependencies({code,stdout,stderr=''}) {
  const text=stdout.trim();
  if(code===0 && text==='All system dependencies are installed.')return [];
  const match=/^Missing system dependencies \((\d+)\):\n([\s\S]+)$/.exec(text);
  assert.ok(code===1 && match,`Playwright dependency simulation failed or changed format (exit ${code}):\n${(stderr||stdout).slice(-2000)}`);
  const packages=match[2].split('\n').map(line=>{assert.match(line,/^  \S+$/);return line.trim();});
  assert.equal(packages.length,Number(match[1]));assert.ok(packages.length>0);
  assert.equal(new Set(packages).size,packages.length);assert.ok(packages.every(value=>packageName.test(value)));
  return packages;
}

export async function runProcess(command,args,{env={},capture=false}={}) {
  return new Promise((resolve,reject)=>{
    const child=spawn(command,args,{env:{...process.env,...env},stdio:capture?['ignore','pipe','pipe']:'inherit'});
    let stdout='',stderr='';
    if(capture){child.stdout.on('data',data=>stdout+=data);child.stderr.on('data',data=>stderr+=data);}
    child.once('error',reject);child.once('close',(code,signal)=>resolve({code,signal,stdout,stderr}));
  });
}

export async function installLinuxDependencies({group,mirrors,source,root,playwrightCli,run=runProcess,now=Date.now,log=console.log}) {
  assert.ok(linuxTestGroups.includes(group),'known Linux CI group required');
  const audio=linuxAudioGroups.includes(group),attempts=[];
  for(const [index,mirror] of mirrors.entries()) {
    assert.ok(index<networkBudgets.mirrors,'bounded mirror attempts');
    const directory=path.join(root,`mirror-${index}`),sourceFile=path.join(directory,'ubuntu.sources');
    for(const name of ['lists/partial','archives/partial','sourceparts'])await mkdir(path.join(directory,name),{recursive:true,mode:0o755});
    await writeFile(sourceFile,sourceForMirror(source,mirror));
    // APT_CONFIG is read first; its private main file is read after the image's
    // apt.conf.d, including zz-retries. Keep the image's other defaults/hooks.
    const finalConfig=path.join(directory,'final.conf'),config=path.join(directory,'apt.conf');
    await writeFile(config,`Dir::Etc::main ${JSON.stringify(finalConfig)};\n`);
    await writeFile(finalConfig,[
      `Dir::Etc::sourcelist ${JSON.stringify(sourceFile)};`,
      `Dir::Etc::sourceparts ${JSON.stringify(path.join(directory,'sourceparts'))};`,
      `Dir::State::lists ${JSON.stringify(path.join(directory,'lists'))};`,
      `Dir::Cache::archives ${JSON.stringify(path.join(directory,'archives'))};`,
      'Acquire::Retries "1";','Acquire::http::Timeout "15";','Acquire::https::Timeout "15";',
      'Acquire::Languages "none";','APT::Update::Error-Mode "any";','APT::Keep-Downloaded-Packages "true";'
    ].join('\n')+'\n');
    const env={APT_CONFIG:config},stage={mirror,stages:[]};attempts.push(stage);log(`APT mirror ${index+1}: ${mirror}`);
    const apt=async(args,seconds)=>{
      const prefix=seconds===undefined?['apt-get']:['timeout','--signal=TERM','--kill-after=5s',`${seconds}s`,'apt-get'];
      const result=await run('sudo',['env',`APT_CONFIG=${config}`,'DEBIAN_FRONTEND=noninteractive',...prefix,...args]);
      stage.stages.push({args,seconds:seconds??null,code:result.code});return result;
    };
    const update=await apt(['update'],networkBudgets.updateSeconds);
    if(update.code!==0){log(`APT update failed: ${update.code}`);continue;}
    const simulate=()=>run('sudo',['env',`APT_CONFIG=${config}`,'DEBIAN_FRONTEND=noninteractive',process.execPath,playwrightCli,'install-deps','--dry-run','chromium'],{env,capture:true});
    const browserPackages=parsePlaywrightDependencies(await simulate());
    const batches=[{packages:[...new Set([...browserPackages,...desktop])],recommends:false},
      ...(audio?[{packages:['pulseaudio'],recommends:true}]:[])];
    const deadline=now()+networkBudgets.downloadSeconds*1000;let downloaded=true;
    for(const batch of batches) {
      const remaining=Math.floor((deadline-now())/1000);
      if(remaining<=0){downloaded=false;break;}
      const result=await apt(['install','--download-only','--no-remove','-y',
        ...(batch.recommends?[]:['--no-install-recommends']),...batch.packages],remaining);
      if(result.code!==0){downloaded=false;log(`APT download failed: ${result.code}`);break;}
    }
    if(!downloaded)continue;
    // Never time-limit or retry dpkg. All network payloads must already exist;
    // a failed offline install is terminal, not a reason to try another mirror.
    for(const batch of batches) {
      const result=await apt(['install','--no-download','--no-remove','-y',
        ...(batch.recommends?[]:['--no-install-recommends']),...batch.packages]);
      assert.equal(result.code,0,'offline dependency installation failed');
    }
    assert.deepEqual(parsePlaywrightDependencies(await simulate()),[],'all pinned Playwright dependencies installed');
    return {mirror,attempts};
  }
  throw new Error(`APT dependencies unavailable after ${attempts.length} bounded mirror attempts; no offline install started`);
}

async function main() {
  assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');
  const release=await readFile('/etc/os-release','utf8');assert.match(release,/^ID=ubuntu$/m);assert.match(release,/^VERSION_ID="24\.04"$/m);
  assert.ok(process.env.RUNNER_TEMP,'GitHub runner temporary directory required');
  const root=await mkdtemp(path.join(process.env.RUNNER_TEMP,'bd-linux-apt-'));
  // APT's _apt sandbox needs to traverse its public index/archive directory.
  const {chmod}=await import('node:fs/promises');await chmod(root,0o755);
  const mirrors=selectAptMirrors(await readFile('/etc/apt/apt-mirrors.txt','utf8'));
  const source=await readFile('/etc/apt/sources.list.d/ubuntu.sources','utf8');
  const playwrightCli=fileURLToPath(new URL('./cli.js',import.meta.resolve('playwright/package.json')));
  const result=await installLinuxDependencies({group:process.env.BD_E2E_GROUP,mirrors,source,root,playwrightCli});
  console.log(`Linux dependencies ready from ${result.mirror}`);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();

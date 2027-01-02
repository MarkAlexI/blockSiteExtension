import { runDailyLimitBfcache } from './daily-limit-bfcache.mjs';
import { startNavigationCacheFixture } from './navigation-cache-fixture.mjs';
import { runActiveDailyLimitUpgrade } from './daily-limit-active-upgrade.mjs';
import { runDailyLimitUpgrade } from './daily-limit-upgrade.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, cp, readFile, rename, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test as base } from 'playwright/test';
import { ExtensionHarness } from './fixtures.mjs';
import { extensionWorker } from './extension-worker.mjs';
import { startNativeWindowManager } from './native-window-manager.mjs';
import { retainedViewBaselines, passiveUpgradeBaseline, dailyLimitPatchUpgradeBaseline, dailyLimitBfcacheUpgradeBaseline, readUpgradeBaseline } from './prepare-upgrade-baseline.mjs';
import { runVersionUpgrade, upgradeUntil, upgradeTimezone } from './version-upgrade.mjs';
import { runtimePaths } from '../tools/package-store.js';
import { expectedVersion } from './target-version.mjs';
import { createPassiveUpgradeOrigin, passiveSnapshot, runPassiveUpgrade, passiveKinds, NATURAL_ALARMS } from './passive-upgrade.mjs';
import { passivePomodoroUpgradeKinds, passiveReadyKind, runPassiveBreakUpgrade } from './passive-break-upgrade.mjs';
import { observeUpgradeFocusAudio } from './upgrade-focus-completion.mjs';

for(const baseline of retainedViewBaselines) base(`native ${baseline.fromVersion} to current version update preserves paid state, Focus and spent Daily Limit`,
  {tag:['@native-visibility','@native-startup-restore','@native-activity-log']},async({},info)=>{
  assert.equal(info.project.use.headless,false);
  const previous=await readUpgradeBaseline(undefined,baseline);
  const natural=baseline!==retainedViewBaselines[0];
  const current=path.resolve(process.env.BD_EXTENSION_PATH || fileURLToPath(new URL('..',import.meta.url)));
  const manifest=JSON.parse(await readFile(path.join(current,'manifest.json'),'utf8'));
  assert.equal(manifest.version,expectedVersion);
  const root=await mkdtemp(path.join(tmpdir(),'bd-chromium-upgrade-'));
  const stable=path.join(root,'runtime');await cp(previous.runtime,stable,{recursive:true});
  const e=new ExtensionHarness(path.join(root,'profile'),info,previous.manifest,stable);
  e.upgradeBaseline=previous;
  e.allowNativeUpgradeManager=true;
  let desktop,audio,watermark=0;
  try {
    desktop=await startNativeWindowManager(info.outputPath('desktop'));
    await e.launch({timezone:upgradeTimezone()});
    if(natural) audio=await observeUpgradeFocusAudio(e);
    const events=()=>{
      const log=e.nativeOwner.activity.snapshot(e.id);assert.deepEqual(log.errors,[]);
      return log.events.filter(v=>v.sequence>watermark&&v.category==='api_event_callback'&&v.api==='runtime.onInstalled')
        .map(v=>({at:v.at,extensionId:v.extensionId,details:{reason:v.args[0].reason,previousVersion:v.args[0].previousVersion}}));
    };
    await runVersionUpgrade(e,{
      identity:async()=>({pid:(await e.nativeOwner.diagnostics()).pid,profile:e.profile,
        ...await e.worker.evaluate(()=>({id:chrome.runtime.id,version:chrome.runtime.getManifest().version}))}),
      installObserver:async()=>{watermark=e.nativeOwner.activity.snapshot(e.id).events.at(-1)?.sequence||0;},
      events,
      baseUrl:'chrome-extension://'+e.id,
      tabUrls:async()=>e.context.pages().map(page=>page.url()),
      readCompletionAudio:()=>audio.read(),
      retainedOptionsState:page=>page.isClosed()?'closed_by_browser':'open',
      reloadRetainedOptions:async page=>{
        if(page.isClosed())return 'closed_by_browser';
        await page.reload({waitUntil:'domcontentloaded'});
        e.options.push(page);
        return 'reloaded';
      },
      update:async()=>{
        const oldWorker=e.worker;
        const stage=path.join(root,'next-runtime');await mkdir(stage);
        for(const name of runtimePaths)await cp(path.join(current,name),path.join(stage,name),{recursive:true});
        await rename(stable,path.join(root,'previous-runtime'));await rename(stage,stable);
        const manager=await e.context.newPage();await manager.goto('chrome://extensions/');
        // Native browser WebUI performs one reload of the installed unpacked
        // path. The native activity log must report update/previousVersion.
        await manager.evaluate(id=>new Promise((resolve,reject)=>{
          chrome.developerPrivate.reload(id,{failQuietly:false},()=>{
            const error=chrome.runtime.lastError;error?reject(new Error(error.message)):resolve();
          });
        }),e.id);
        await upgradeUntil(events,v=>v.length>0,'native Chromium update delivery');
        await upgradeUntil(()=>e.context.serviceWorkers().includes(oldWorker),present=>!present,'previous worker unloaded');
        e.manifest=manifest;e.options=[];
        const selected=await extensionWorker(e.context,manifest);e.worker=selected.worker;
        assert.equal(selected.identity.id,e.id);
      },
      evidence:value=>info.attach('native-version-upgrade',{body:JSON.stringify(value,null,2),contentType:'application/json'})
    },{completion:natural?'alarm':'stop'});
    assert.deepEqual(e.pageErrors,[]);
  } finally {
    try {
      if(audio) {await audio.close();await info.attach('upgrade-focus-audio',{
        body:JSON.stringify(audio.read(),null,2),contentType:'application/json'});}
    } finally {
      try {await e.close();} finally {await desktop?.close();
        if(e.browserCleanupComplete)await rm(root,{recursive:true,force:true});}
    }
  }
});

for(const kind of [...passiveKinds,...passivePomodoroUpgradeKinds])base(`native 5.7.12 update: first HTTP before any extension view (${kind})`,
  {tag:['@native-visibility','@native-startup-restore','@native-activity-log']},async({},info)=>{
  if((kind==='pro-pomodoro-break-auto'||kind===passiveReadyKind))info.setTimeout(270_000);
  else if(kind==='pro-pomodoro-natural'||passivePomodoroUpgradeKinds.includes(kind))info.setTimeout(210_000);
  assert.equal(info.project.use.headless,false);
  const previous=await readUpgradeBaseline(undefined,passiveUpgradeBaseline);
  const current=path.resolve(process.env.BD_EXTENSION_PATH||fileURLToPath(new URL('..',import.meta.url)));
  const manifest=JSON.parse(await readFile(path.join(current,'manifest.json'),'utf8'));
  assert.equal(manifest.version,expectedVersion);
  const root=await mkdtemp(path.join(tmpdir(),'bd-passive-upgrade-'));
  const stable=path.join(root,'runtime');await cp(previous.runtime,stable,{recursive:true});
  const e=new ExtensionHarness(path.join(root,'profile'),info,previous.manifest,stable);
  e.upgradeBaseline=previous;e.allowNativeUpgradeManager=true;
  let desktop,origin,watermark=0;
  try {
    origin=await createPassiveUpgradeOrigin();e.startupFixture=origin;
    desktop=await startNativeWindowManager(info.outputPath('desktop'));
    await e.launch({timezone:upgradeTimezone()});
    const events=()=>{
      const log=e.nativeOwner.activity.snapshot(e.id);assert.deepEqual(log.errors,[]);
      return log.events.filter(v=>v.sequence>watermark&&v.category==='api_event_callback'&&v.api==='runtime.onInstalled')
        .map(v=>({at:v.at,extensionId:v.extensionId,details:{reason:v.args[0].reason,previousVersion:v.args[0].previousVersion}}));
    };
    const run=passivePomodoroUpgradeKinds.includes(kind)?runPassiveBreakUpgrade:runPassiveUpgrade;
    await run(e,{
      urls:origin.urls,blockedBase:`chrome-extension://${e.id}`,requests:()=>origin.requests,
      navigate:(keeper,url)=>keeper.goto(url),url:keeper=>keeper.url(),
      identity:async()=>{
        // A natural case gets state from the final blocked document first.
        // Worker acquisition here is only for identity after every HTTP gate.
        if(!e.worker){
          const selected=await extensionWorker(e.context,manifest);e.worker=selected.worker;
          assert.equal(selected.identity.id,e.id);
        }
        return {pid:(await e.nativeOwner.diagnostics()).pid,profile:e.profile,
          ...await e.worker.evaluate(()=>({id:chrome.runtime.id,version:chrome.runtime.getManifest().version}))};
      },
      closeViews:async keeper=>{
        for(const page of e.context.pages())if(page!==keeper)await page.close();
        assert.deepEqual(e.context.pages(),[keeper]);e.options=[];
      },
      installObserver:async()=>{watermark=e.nativeOwner.activity.snapshot(e.id).events.at(-1)?.sequence||0;},
      events,
      phaseAlarms:()=>{
        const log=e.nativeOwner.activity.snapshot(e.id,watermark);assert.deepEqual(log.errors,[]);
        return log.events.filter(event=>event.category==='api_event_callback'&&event.api==='alarms.onAlarm'&&
          NATURAL_ALARMS.includes(event.args?.[0]?.name)).map(event=>({at:event.at,extensionId:event.extensionId,
            alarm:{name:event.args[0].name,scheduledTime:event.args[0].scheduledTime}}));
      },
      update:async()=>{
        const oldWorker=e.worker;
        const stage=path.join(root,'next-runtime');await mkdir(stage);
        for(const name of runtimePaths)await cp(path.join(current,name),path.join(stage,name),{recursive:true});
        await rename(stable,path.join(root,'previous-runtime'));await rename(stage,stable);
        const manager=await e.context.newPage();
        try {
          await manager.goto('chrome://extensions/');
          await manager.evaluate(id=>new Promise((resolve,reject)=>{
            chrome.developerPrivate.reload(id,{failQuietly:false},()=>{
              const error=chrome.runtime.lastError;error?reject(new Error(error.message)):resolve();
            });
          }),e.id);
        } finally {await manager.close();}
        await upgradeUntil(()=>e.context.serviceWorkers().includes(oldWorker),present=>!present,'previous worker unloaded');
        e.manifest=manifest;e.worker=null;
      },
      assertNoViews:async keeper=>{
        assert.deepEqual(e.context.pages(),[keeper]);
        assert.equal(keeper.url(),'about:blank');return [keeper.url()];
      },
      // Acquiring/evaluating the new worker is AFTER every HTTP gate.
      snapshot:async()=>{
        const selected=await extensionWorker(e.context,manifest);e.worker=selected.worker;
        assert.equal(selected.identity.id,e.id);
        return e.worker.evaluate(passiveSnapshot);
      },
      evidence:value=>info.attach('native-passive-version-upgrade',{body:JSON.stringify(value,null,2),contentType:'application/json'})
    },kind);
    assert.deepEqual(e.pageErrors,[]);
  } finally {
    try {await e.close();}finally{
      try{await desktop?.close();}finally{await origin?.close();if(e.browserCleanupComplete)await rm(root,{recursive:true,force:true});}
    }
  }
});

base('native hidden Daily Limit update retains milliseconds and rearms a real deadline',
  {tag:['@native-visibility','@native-startup-restore','@native-activity-log']},async({},info)=>{
  assert.equal(info.project.use.headless,false);
  const previous=await readUpgradeBaseline(undefined,passiveUpgradeBaseline);
  const current=path.resolve(process.env.BD_EXTENSION_PATH||fileURLToPath(new URL('..',import.meta.url)));
  const manifest=JSON.parse(await readFile(path.join(current,'manifest.json'),'utf8'));
  assert.equal(manifest.version,expectedVersion);
  const root=await mkdtemp(path.join(tmpdir(),'bd-daily-hidden-upgrade-'));
  const stable=path.join(root,'runtime');await cp(previous.runtime,stable,{recursive:true});
  const e=new ExtensionHarness(path.join(root,'profile'),info,previous.manifest,stable);
  e.upgradeBaseline=previous;e.allowNativeUpgradeManager=true;
  const evidence={from:previous.manifest.version,to:manifest.version};
  let desktop,origin;
  try {
    origin=await createPassiveUpgradeOrigin();e.startupFixture=origin;
    desktop=await startNativeWindowManager(info.outputPath('desktop'));
    await e.launch({timezone:upgradeTimezone()});
    await runDailyLimitUpgrade(e,{current,manifest,root,stable,origin,evidence});
    assert.deepEqual(e.pageErrors,[]);
  }finally{
    try {
      evidence.network=origin?.requests;
      if(e.nativeOwner?.activity&&e.id)evidence.native=e.nativeOwner.activity.snapshot(e.id,evidence.pauseWatermark||0);
      await info.attach('native-daily-hidden-upgrade',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});
    }finally{
      try{await e.close();}finally{
        try{await desktop?.close();}finally{await origin?.close();if(e.browserCleanupComplete)await rm(root,{recursive:true,force:true});}
      }
    }
  }
});

for(const [label,baseline,update] of [
  ['no-update control',passiveUpgradeBaseline,false],
  ['5.7.12 upgrade',passiveUpgradeBaseline,true],
  ['5.8.0 patch upgrade',dailyLimitPatchUpgradeBaseline,true]
]) base(`native foreground Daily Limit near expiry: ${label}`,
  {tag:['@native-visibility','@native-startup-restore','@native-activity-log']},async({},info)=>{
  assert.equal(info.project.use.headless,false);
  const previous=await readUpgradeBaseline(undefined,baseline);
  const current=path.resolve(process.env.BD_EXTENSION_PATH||fileURLToPath(new URL('..',import.meta.url)));
  const manifest=update?JSON.parse(await readFile(path.join(current,'manifest.json'),'utf8')):previous.manifest;
  if(update)assert.equal(manifest.version,expectedVersion);
  const root=await mkdtemp(path.join(tmpdir(),'bd-daily-active-upgrade-'));
  const stable=path.join(root,'runtime');await cp(previous.runtime,stable,{recursive:true});
  const e=new ExtensionHarness(path.join(root,'profile'),info,previous.manifest,stable);
  e.upgradeBaseline=previous;e.allowNativeUpgradeManager=true;
  const evidence={from:previous.manifest.version,to:manifest.version,update};
  let desktop,origin;
  try {
    origin=await createPassiveUpgradeOrigin();e.startupFixture=origin;
    desktop=await startNativeWindowManager(info.outputPath('desktop'));
    await e.launch({timezone:upgradeTimezone()});
    await runActiveDailyLimitUpgrade(e,{current,manifest,root,stable,origin,evidence,update});
    assert.deepEqual(e.pageErrors,[]);
  }finally{
    try {
      evidence.network=origin?.requests;
      if(e.nativeOwner?.activity&&e.id)evidence.native=e.nativeOwner.activity.snapshot(e.id,evidence.forkWatermark||0);
      await info.attach('native-daily-active-upgrade',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});
    }finally{
      try{await e.close();}finally{
        try{await desktop?.close();}finally{await origin?.close();if(e.browserCleanupComplete)await rm(root,{recursive:true,force:true});}
      }
    }
  }
});

for(const scenario of [
  {title:'current no-update control',baseline:null},
  {title:'5.8.1 update',baseline:dailyLimitBfcacheUpgradeBaseline},
  {title:`5.8.0 to 5.8.1 to ${expectedVersion} repeated update`,baseline:dailyLimitPatchUpgradeBaseline,
    intermediate:dailyLimitBfcacheUpgradeBaseline}
]) base(`native Daily Limit BFCache: ${scenario.title}`,
  {tag:['@native-visibility','@native-startup-restore','@native-activity-log']},async({},info)=>{
  assert.equal(info.project.use.headless,false);
  const current=path.resolve(process.env.BD_EXTENSION_PATH||fileURLToPath(new URL('..',import.meta.url)));
  const manifest=JSON.parse(await readFile(path.join(current,'manifest.json'),'utf8'));
  assert.equal(manifest.version,expectedVersion);
  const previous=scenario.baseline?await readUpgradeBaseline(undefined,scenario.baseline):null;
  const intermediate=scenario.intermediate?await readUpgradeBaseline(undefined,scenario.intermediate):null;
  const update=Boolean(previous);
  const stages=update?[...(intermediate?[{source:intermediate.runtime,manifest:intermediate.manifest,receipt:intermediate.receipt}]:[]),
    {source:current,manifest}]:[];
  const root=await mkdtemp(path.join(tmpdir(),'bd-daily-bfcache-'));
  const stable=path.join(root,'runtime');await mkdir(stable);
  for(const name of runtimePaths)await cp(path.join(previous?.runtime||current,name),path.join(stable,name),{recursive:true});
  const initial=previous?.manifest||manifest;
  const e=new ExtensionHarness(path.join(root,'profile'),info,initial,stable);
  if(previous)e.upgradeBaseline=previous;
  e.allowNativeUpgradeManager=update;
  const evidence={from:initial.version,to:manifest.version,update,
    baseline:previous?{commit:previous.receipt.commit,sha256:previous.receipt.sha256}:null};
  let desktop,server;
  try {
    server=await startNavigationCacheFixture();e.navigationFixture=server;
    desktop=await startNativeWindowManager(info.outputPath('desktop'));
    await e.launch({timezone:upgradeTimezone()});
    await runDailyLimitBfcache(e,{manifest,root,stable,server,evidence,stages});
    assert.deepEqual(e.pageErrors,[]);
  }finally{
    try {
      evidence.network=server?.requests;
      if(e.nativeOwner?.activity&&e.id)evidence.native=e.nativeOwner.activity.snapshot(e.id);
      await info.attach('native-daily-bfcache',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});
    }finally{
      try{await e.close();}finally{
        try{await desktop?.close();}finally{await server?.close();if(e.browserCleanupComplete)await rm(root,{recursive:true,force:true});}
      }
    }
  }
});

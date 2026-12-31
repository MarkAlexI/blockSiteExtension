import assert from 'node:assert/strict';
import {mkdir,cp,rename} from 'node:fs/promises';
import path from 'node:path';
import {runtimePaths} from '../tools/package-store.js';
import {extensionWorker} from './extension-worker.mjs';
import {upgradeUntil} from './version-upgrade.mjs';
import {assertPassiveNavigation,assertUpdateReceipt,passiveSnapshot} from './passive-upgrade.mjs';
import {dailyKey,dailyBudgetMs,spentMs,owners,deadline,blocked,dailyWrites,creates,clears,deliveries,dnrAdds,
  assertHiddenActivity,assertResumedBudget,assertVisibleActivity,assertNativeDeadline,assertNaturalExhaustion,assertRetainedDocument} from './daily-limit-upgrade-evidence.mjs';

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const documentState=()=>({url:location.href,timeOrigin:performance.timeOrigin,
  marker:window.__bdDailyUpgradeMarker,value:document.querySelector('#bd-daily-marker')?.value,
  visibility:document.visibilityState,focused:document.hasFocus()});

// Unlike Firefox, Chromium does not expose a comparable passive parent-process
// storage/alarms/DNR getter. Use the native live ActivityLog between durable
// pre-update and post-HTTP API reads. API requests are not commit receipts.
export async function runDailyLimitUpgrade(e,{current,manifest,root,stable,origin,evidence}) {
  const log=(since=0)=>{
    const value=e.nativeOwner.activity.snapshot(e.id,since);
    assert.deepEqual(value.errors,[]);
    return value;
  };
  const oldSnapshot=()=>e.worker.evaluate(passiveSnapshot);
  const nativeIdentity=async()=>({pid:(await e.nativeOwner.diagnostics()).pid,profile:e.profile});
  const eventsSince=mark=>log(mark).events;
  const url=origin.urls.preflight,host=new URL(url).hostname,blockedUrl=origin.urls.firstPro;
  const base='chrome-extension://'+e.id;
  await e.seed({rules:[{id:751,blockURL:host,redirectURL:'',category:'social',isWhitelist:false,
    assignments:[{listId:'general',disabledByUser:false,blockingMode:'daily_limit',schedule:null,dailyLimit:{minutes:1}}]}],
    rawUsage:{version:2,usageSeconds:{[dailyKey]:40},usageRemaindersMs:{[dailyKey]:417},lastSample:null},showNotifications:false});
  const options=await e.openOptions();await e.reconcile(options);
  const keeper=await e.newPage(),page=await e.newPage();
  await keeper.bringToFront();
  await page.goto(url);
  for(const p of e.context.pages())if(![keeper,page].includes(p))await p.close();
  e.options=[];
  const noViews=()=>{
    assert.equal(e.context.pages().length,2,'no extension view before real HTTP gate');
    assert.ok(e.context.pages().includes(keeper)&&e.context.pages().includes(page));
    assert.equal(keeper.url(),'about:blank');assert.equal(page.url(),url);
  };
  noViews();
  await upgradeUntil(()=>page.evaluate(documentState),d=>d.visibility==='hidden','initial hidden matching document');
  await page.evaluate(()=>{window.__bdDailyUpgradeMarker='same-document';const input=document.createElement('input');
    input.id='bd-daily-marker';input.value='retained input';document.body.append(input);});
  evidence.seed=await oldSnapshot();
  assert.equal(spentMs(evidence.seed),40417);assert.deepEqual(owners(evidence.seed),[]);
  assertPassiveNavigation({url,finalUrl:page.url(),requests:origin.requests},base);
  const initialFront=Date.now();await page.bringToFront();
  evidence.document=await upgradeUntil(()=>page.evaluate(documentState),d=>d.visibility==='visible'&&d.focused,'actual foreground document');
  evidence.active=await upgradeUntil(oldSnapshot,s=>owners(s).includes(dailyKey)&&!!deadline(s),'pre-update active deadline');
  assertResumedBudget(evidence.seed,evidence.active,initialFront);
  assert.equal(blocked(evidence.active),false);
  assert.ok(Math.abs(deadline(evidence.active).scheduledTime-
    (evidence.active.dailyRuleUsage.lastSample.timestamp+dailyBudgetMs-spentMs(evidence.active)))<1000);
  await delay(2200);
  evidence.hideStarted=Date.now();await keeper.bringToFront();
  const hiddenDoc=await upgradeUntil(()=>page.evaluate(documentState),d=>d.visibility==='hidden','actual hidden matching document');
  assertRetainedDocument(evidence.document,hiddenDoc,'hidden');
  evidence.paused=await upgradeUntil(oldSnapshot,s=>owners(s).length===0&&!deadline(s),'durable pre-update pause');
  const charged=spentMs(evidence.paused)-spentMs(evidence.seed);
  assert.ok(charged>=1500&&charged<=evidence.paused.now-initialFront,'only measured foreground interval charged');
  assert.ok(spentMs(evidence.paused)<dailyBudgetMs);assert.equal(blocked(evidence.paused),false);
  evidence.identityBefore={...await nativeIdentity(),id:evidence.paused.id,version:evidence.paused.version};
  assert.equal(evidence.identityBefore.version,'5.7.12');assert.equal(evidence.paused.settings.showNotifications,false);
  const mark=log().lastSequence;evidence.pauseWatermark=mark;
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
  }finally{await manager.close();}
  await keeper.bringToFront();
  await upgradeUntil(()=>e.context.serviceWorkers().includes(oldWorker),present=>!present,'previous worker unloaded');
  e.manifest=manifest;e.worker=null;
  const readUpdate=()=>eventsSince(mark).filter(v=>v.category==='api_event_callback'&&v.api==='runtime.onInstalled')
    .map(v=>({at:v.at,extensionId:v.extensionId,details:{reason:v.args[0].reason,previousVersion:v.args[0].previousVersion}}));
  evidence.updateEvents=await upgradeUntil(readUpdate,v=>v.length>0,'native update receipt');
  assertUpdateReceipt(evidence.updateEvents,e.id,'5.7.12');
  evidence.hiddenStart=Date.now();evidence.hidden=[];
  do {
    noViews();
    const doc=await page.evaluate(documentState);assertRetainedDocument(evidence.document,doc,'hidden');
    const activity=log(mark);assertHiddenActivity(evidence.paused,activity.events);
    evidence.hidden.push({at:Date.now(),sequence:activity.lastSequence,document:doc});
    await delay(250);
  }while(Date.now()-evidence.hiddenStart<6500);
  evidence.hiddenEnd=Date.now();
  const hiddenLog=log(mark);evidence.hiddenActivity=hiddenLog.events;
  assertHiddenActivity(evidence.paused,hiddenLog.events);
  const resumeMark=hiddenLog.lastSequence;evidence.resumeWatermark=resumeMark;
  evidence.resumeStarted=Date.now();await page.bringToFront();
  evidence.resumedDocument=await upgradeUntil(()=>page.evaluate(documentState),d=>d.visibility==='visible'&&d.focused,'same foreground document');
  assertRetainedDocument(evidence.document,evidence.resumedDocument,'visible');
  const resumedWrite=await upgradeUntil(()=>dailyWrites(eventsSince(resumeMark)).find(s=>owners(s).includes(dailyKey)),Boolean,'new native foreground usage write');
  evidence.resumed=resumedWrite;
  assertResumedBudget(evidence.paused,resumedWrite,evidence.resumeStarted);
  // Delayed stderr from before activation may arrive after its watermark.
  // Inspect the persisted sample timestamp and enforce the pre-resume prefix.
  assertHiddenActivity(evidence.paused,eventsSince(resumeMark).filter(v=>v.sequence<resumedWrite.event.sequence));
  const creation=await upgradeUntil(()=>creates(eventsSince(resumeMark)).find(v=>v.sequence>resumedWrite.event.sequence),
    Boolean,'real deadline creation request');
  evidence.creation=creation;const due=assertNativeDeadline(resumedWrite,creation);
  const expired=await upgradeUntil(()=>{
    const events=eventsSince(resumeMark);
    const alarm=deliveries(events),adds=dnrAdds(events);
    if(adds.length)assert.ok(alarm.length&&adds.every(v=>v.sequence>alarm[0].sequence),'no premature DNR request');
    return events;
  },events=>{const adds=dnrAdds(events);return adds.length&&clears(events).some(v=>v.sequence>adds.at(-1).sequence);},
  'native alarm, exhaustion and awaited DNR sync',Math.max(0,due-Date.now())+15000);
  evidence.exhaustionActivity=expired;
  assertNaturalExhaustion(expired,due);
  const spentAtExhaustion=assertVisibleActivity(evidence.paused,expired.filter(v=>v.sequence>=resumedWrite.event.sequence),evidence.resumeStarted);
  // No worker evaluation, extension UI or synthetic sampler since the pause.
  // Native ActivityLog requests do not prove commits. Check real HTTP now,
  // then query actual durable storage/alarms/DNR of the updated extension.
  const observe=async(target,reason)=>{
    const p=await e.newPage(target);
    const observation={url:target,finalUrl:p.url(),requests:origin.requests.filter(r=>r.url===target)};
    assertPassiveNavigation(observation,base,reason);return observation;
  };
  evidence.blocked=await observe(blockedUrl,'daily_limit');
  evidence.allowed=await observe(origin.urls.control,null);
  assertPassiveNavigation({...evidence.blocked,requests:origin.requests},base,'daily_limit');
  const selected=await extensionWorker(e.context,manifest);e.worker=selected.worker;
  evidence.after=await oldSnapshot();
  evidence.identityAfter={...await nativeIdentity(),id:selected.identity.id,version:selected.identity.version};
  for(const k of ['pid','profile','id'])assert.equal(evidence.identityAfter[k],evidence.identityBefore[k]);
  assert.equal(evidence.identityAfter.version,manifest.version);
  assert.equal(evidence.after.dailyRuleUsage.date,evidence.paused.dailyRuleUsage.date);
  assert.ok(spentMs(evidence.after)>=Math.max(dailyBudgetMs,spentAtExhaustion),'durable exhaustion confirms native writes');
  assert.ok(spentMs(evidence.after)-spentMs(evidence.paused)<=evidence.after.now-evidence.resumeStarted,'durable usage only charges known foreground time');
  assert.equal(blocked(evidence.after),true);
  assert.equal(deadline(evidence.after),undefined);
  evidence.finalActivity=eventsSince(mark);
  assertUpdateReceipt(readUpdate(),e.id,'5.7.12');
  assert.equal(deliveries(evidence.finalActivity).length,1);
}

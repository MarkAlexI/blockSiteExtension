import assert from 'node:assert/strict';
import {cp,mkdir,rename} from 'node:fs/promises';
import path from 'node:path';
import {runtimePaths} from '../tools/package-store.js';
import {extensionWorker} from './extension-worker.mjs';
import {upgradeUntil} from './version-upgrade.mjs';
import {assertPassiveNavigation,assertUpdateReceipt,passiveSnapshot} from './passive-upgrade.mjs';
import {dailyKey,dailyBudgetMs,spentMs,owners,deadline,blocked,clears,deliveries,dnrAdds,
  assertResumedBudget,assertVisibleActivity,assertActiveDeadline,
  assertRetainedDocument} from './daily-limit-upgrade-evidence.mjs';

const documentState=()=>({url:location.href,timeOrigin:performance.timeOrigin,
  marker:window.__bdDailyUpgradeMarker,value:document.querySelector('#bd-daily-marker')?.value,
  visibility:document.visibilityState,focused:document.hasFocus(),transitions:window.__bdDailyTransitions});

// A hidden, pre-opened WebUI performs the replacement. Opening or closing a
// manager tab during the accounting interval would create an activation event
// that could repair a missing deadline and conceal the regression.
export async function runActiveDailyLimitUpgrade(e,{current,manifest,root,stable,origin,evidence,update}) {
  const log=(since=0)=>{
    const value=e.nativeOwner.activity.snapshot(e.id,since);
    assert.deepEqual(value.errors,[]);
    return value;
  };
  const snapshot=()=>e.worker.evaluate(passiveSnapshot);
  const nativeIdentity=async()=>({pid:(await e.nativeOwner.diagnostics()).pid,profile:e.profile});
  const host=new URL(origin.urls.preflight).hostname,base='chrome-extension://'+e.id;
  await e.seed({rules:[{id:751,blockURL:host,redirectURL:'',category:'social',isWhitelist:false,
    assignments:[{listId:'general',disabledByUser:false,blockingMode:'daily_limit',schedule:null,dailyLimit:{minutes:1}}]}],
    rawUsage:{version:2,usageSeconds:{[dailyKey]:48},usageRemaindersMs:{[dailyKey]:417},lastSample:null},showNotifications:false});
  const options=await e.openOptions();await e.reconcile(options);
  const keeper=await e.newPage(),manager=await e.context.newPage(),page=await e.newPage();
  await manager.goto('chrome://extensions/');
  const stage=path.join(root,'next-runtime');
  if(update) {
    await mkdir(stage);
    for(const name of runtimePaths)await cp(path.join(current,name),path.join(stage,name),{recursive:true});
  }
  await keeper.bringToFront();await page.goto(origin.urls.preflight);
  for(const p of e.context.pages())if(![keeper,manager,page].includes(p))await p.close();
  e.options=[];
  await upgradeUntil(()=>page.evaluate(documentState),d=>d.visibility==='hidden','initial hidden matching document');
  await page.evaluate(()=>{
    window.__bdDailyUpgradeMarker='same-document';
    const input=document.createElement('input');input.id='bd-daily-marker';input.value='retained input';document.body.append(input);
  });
  evidence.seed=await snapshot();
  assert.equal(spentMs(evidence.seed),48417);assert.deepEqual(owners(evidence.seed),[]);
  assertPassiveNavigation({url:origin.urls.preflight,finalUrl:page.url(),requests:origin.requests},base);
  const front=Date.now();await page.bringToFront();
  evidence.document=await upgradeUntil(()=>page.evaluate(documentState),d=>d.visibility==='visible'&&d.focused,'actual foreground document');
  assert.equal(await manager.evaluate(()=>document.visibilityState),'hidden');
  await page.evaluate(()=>{
    window.__bdDailyTransitions=[];
    document.addEventListener('visibilitychange',()=>window.__bdDailyTransitions.push('visibility:'+document.visibilityState));
    for(const name of ['focus','blur'])window.addEventListener(name,()=>window.__bdDailyTransitions.push(name));
  });
  evidence.before=await upgradeUntil(snapshot,s=>owners(s).includes(dailyKey)&&!!deadline(s),'pre-fork active deadline');
  assertResumedBudget(evidence.seed,evidence.before,front);
  assert.equal(blocked(evidence.before),false);
  const originalDue=deadline(evidence.before).scheduledTime;
  assert.ok(Math.abs(originalDue-(evidence.before.dailyRuleUsage.lastSample.timestamp+dailyBudgetMs-spentMs(evidence.before)))<1000);
  evidence.identityBefore={...await nativeIdentity(),id:evidence.before.id,version:evidence.before.version};
  assert.equal(evidence.identityBefore.version,evidence.from);
  assert.ok(originalDue-Date.now()>3500,'fixture must leave a positive near-expiry interval');
  const mark=log().lastSequence;evidence.forkWatermark=mark;
  const events=()=>log(mark).events;
  const updates=()=>events().filter(v=>v.category==='api_event_callback'&&v.api==='runtime.onInstalled')
    .map(v=>({at:v.at,extensionId:v.extensionId,details:{reason:v.args[0].reason,previousVersion:v.args[0].previousVersion}}));
  const continuous=async()=>{
    assert.equal(e.context.pages().length,3,'no tab creation or removal before HTTP gate');
    const doc=await page.evaluate(documentState);
    assertRetainedDocument(evidence.document,doc,'visible');
    assert.equal(doc.focused,true);assert.deepEqual(doc.transitions,[],'no visibility, focus or activation workaround');
    assert.equal(await manager.evaluate(()=>document.visibilityState),'hidden');
    return doc;
  };
  if(update) {
    const oldWorker=e.worker;
    await rename(stable,path.join(root,'previous-runtime'));await rename(stage,stable);
    await manager.evaluate(id=>new Promise((resolve,reject)=>{
      chrome.developerPrivate.reload(id,{failQuietly:false},()=>{
        const error=chrome.runtime.lastError;error?reject(new Error(error.message)):resolve();
      });
    }),e.id);
    await upgradeUntil(()=>e.context.serviceWorkers().includes(oldWorker),present=>!present,'previous worker unloaded');
    e.manifest=manifest;e.worker=null;
    evidence.updateEvents=await upgradeUntil(updates,v=>v.length>0,'native update receipt');
    assertUpdateReceipt(evidence.updateEvents,e.id,evidence.from);
    assert.ok(evidence.updateEvents[0].at<originalDue,'update must be delivered before former deadline');
  }
  await continuous();
  // No worker interrogation, synthetic sampler or foreground changes between
  // fork and real HTTP gate. Only native ActivityLog and document state.
  const expired=await upgradeUntil(async()=>{
    evidence.continuousDocument=await continuous();
    const entries=events(),alarm=deliveries(entries),adds=dnrAdds(entries);
    if(adds.length)assert.ok(alarm.length&&adds.every(v=>v.sequence>alarm[0].sequence),'no premature DNR request');
    return entries;
  },entries=>{const adds=dnrAdds(entries);return adds.length&&clears(entries).some(v=>v.sequence>adds.at(-1).sequence);},
  'native active deadline, exhaustion and awaited DNR sync',Math.max(0,originalDue-Date.now())+15000);
  evidence.exhaustionActivity=expired;
  const due=assertActiveDeadline(evidence.before,expired);
  const charged=assertVisibleActivity(evidence.before,expired,evidence.before.dailyRuleUsage.lastSample.timestamp);
  evidence.due=due;
  const observe=async(target,reason)=>{
    const p=await e.newPage(target);
    const result={url:target,finalUrl:p.url(),requests:origin.requests.filter(r=>r.url===target)};
    assertPassiveNavigation(result,base,reason);return result;
  };
  evidence.blocked=await observe(origin.urls.firstPro,'daily_limit');
  evidence.allowed=await observe(origin.urls.control,null);
  assertPassiveNavigation({...evidence.blocked,requests:origin.requests},base,'daily_limit');
  const selected=await extensionWorker(e.context,manifest);e.worker=selected.worker;
  evidence.after=await snapshot();
  evidence.identityAfter={...await nativeIdentity(),id:selected.identity.id,version:selected.identity.version};
  for(const k of ['pid','profile','id'])assert.equal(evidence.identityAfter[k],evidence.identityBefore[k]);
  assert.equal(evidence.identityAfter.version,manifest.version);
  assert.equal(evidence.after.dailyRuleUsage.date,evidence.before.dailyRuleUsage.date);
  assert.ok(spentMs(evidence.after)>=Math.max(charged,dailyBudgetMs));
  assert.equal(blocked(evidence.after),true);assert.equal(deadline(evidence.after),undefined);
  evidence.finalActivity=events();
  if(update)assertUpdateReceipt(updates(),e.id,evidence.from);
  else assert.deepEqual(updates(),[]);
  assert.equal(deliveries(evidence.finalActivity).length,1);
}

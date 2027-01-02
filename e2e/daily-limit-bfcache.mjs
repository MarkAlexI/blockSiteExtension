import assert from 'node:assert/strict';
import {mkdir,cp,rename} from 'node:fs/promises';
import path from 'node:path';
import {runtimePaths} from '../tools/package-store.js';
import {extensionWorker} from './extension-worker.mjs';
import {upgradeUntil} from './version-upgrade.mjs';
import {assertPassiveNavigation,passiveSnapshot} from './passive-upgrade.mjs';
import {dailyKey,dailyBudgetMs,spentMs,owners,deadline,blocked,dailyWrites,clears,deliveries,dnrAdds,
  assertHiddenActivity,assertResumedBudget,assertVisibleActivity,assertNaturalExhaustion} from './daily-limit-upgrade-evidence.mjs';
import {classifyHistory,assertPausedSegment,pausedReceipt,resumedReceipt,nativeUpdateReceipts,assertUpgradeHop} from './daily-limit-bfcache-evidence.mjs';

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const historyState=()=>({...window.__bdDailyHistory,path:location.pathname,visibility:document.visibilityState,
  focused:document.hasFocus(),draft:document.querySelector('#draft')?.value,
  events:JSON.parse(sessionStorage.getItem('bd-daily-history')||'[]')});

// Native ActivityLog is passive: no evaluation of the service worker, no
// keepalive message/port, and no extension page from the pre-fork read until
// the final actual HTTP gates. The Chrome WebUI is a retained background tab.
export async function runDailyLimitBfcache(e,{manifest,root,stable,server,evidence,stages}) {
  const update=stages.length>0;
  const A=server.origin+'/cache/history/daily-a',B=server.origin+'/cache/history/daily-b';
  const base='chrome-extension://'+e.id;
  const log=(since=0)=>{
    const result=e.nativeOwner.activity.snapshot(e.id,since);
    assert.deepEqual(result.errors,[]);return result;
  };
  const mark=()=>log().lastSequence;
  const events=since=>log(since).events;
  const gets=url=>server.requests.filter(r=>r.url===url&&r.method==='GET').length;
  const snapshot=()=>e.worker.evaluate(passiveSnapshot);
  const nativeIdentity=async()=>({pid:(await e.nativeOwner.diagnostics()).pid,profile:e.profile});
  evidence.phases=[];evidence.upgradeHops=[];evidence.rawObserverCleanup='INCONCLUSIVE (no native raw DOM listener inspector)';
  await e.seed({rules:[{id:751,blockURL:A,redirectURL:'',category:'social',isWhitelist:false,
    assignments:[{listId:'general',disabledByUser:false,blockingMode:'daily_limit',schedule:null,dailyLimit:{minutes:1}}]}],
    rawUsage:{version:2,usageSeconds:{[dailyKey]:40},usageRemaindersMs:{[dailyKey]:417},lastSample:null}, showNotifications:false});
  const options=await e.openOptions();await e.reconcile(options);
  const manager=update?await e.newPage('chrome://extensions/'):null;
  const keeper=await e.newPage(),page=await e.newPage();
  await keeper.bringToFront();await page.goto(A);
  const fixturePages=[keeper,page,...(manager?[manager]:[])];
  for(const p of e.context.pages())if(!fixturePages.includes(p))await p.close();
  e.options=[];
  const noViews=()=>{
    assert.deepEqual(e.context.pages().map(p=>p.url()).sort(),fixturePages.map(p=>p.url()).sort(),
      'only the original fixture tabs; no extension views');
    assert.ok(fixturePages.every(p=>e.context.pages().includes(p)),'same fixture page identities');
    assert.equal(keeper.url(),'about:blank');
    if(manager)assert.equal(manager.url(),'chrome://extensions/');
  };
  // Browser navigation can transiently destroy the JS world. Only tolerate
  // this explicit renderer transition, not arbitrary test errors.
  const readHistory=async()=>{
    try{return await page.evaluate(historyState);}
    catch(error){if(/Execution context was destroyed|Cannot find context with specified id/.test(error.message))return null;throw error;}
  };
  const shown=(url,since=0)=>upgradeUntil(readHistory,d=>d?.path===new URL(url).pathname&&d.visibility==='visible'&&d.focused&&
    d.events.some(x=>x.type==='pageshow'&&x.token===d.token&&x.at>=since),'trusted foreground document');
  const traverse=async(direction,url,before,allowEviction=false)=>{
    const count=gets(url),started=Date.now();
    await page.evaluate(direction=>history[direction](),direction);
    const result=await shown(url,started);
    const outcome=classifyHistory(before,result,count,gets(url),{allowEviction});
    evidence.phases.push({name:direction,url,started,result,outcome,getsBefore:count,getsAfter:gets(url)});
    return {result,started,outcome};
  };
  const pause=async(active,since,started)=>{
    const receipt=await upgradeUntil(()=>pausedReceipt(events(since)),Boolean,'native pause write then alarm clear');
    assertPausedSegment(active,receipt.paused,started);
    assertVisibleActivity(active,events(since).filter(x=>x.sequence<=receipt.paused.event.sequence),active.dailyRuleUsage.lastSample.timestamp);
    return {...receipt,mark:receipt.clear.sequence};
  };
  const hold=async(name,before,since,ms)=>{
    const until=Date.now()+ms;
    do {noViews();assertHiddenActivity(before,events(since));await delay(200);}while(Date.now()<until);
    const end=mark();assertHiddenActivity(before,events(since));
    evidence.phases.push({name,from:since,to:end,spent:spentMs(before)});
    return end;
  };
  const resume=(before,since,started)=>upgradeUntil(()=>resumedReceipt(events(since),before,started),Boolean,
    'native foreground write and rearmed alarm');
  const first=await upgradeUntil(readHistory,d=>d?.visibility==='hidden','matching page starts hidden');
  assert.ok(first.token);
  evidence.seed=await snapshot();
  assert.equal(spentMs(evidence.seed),40417);
  assert.deepEqual(owners(evidence.seed),[]);
  assert.equal(deadline(evidence.seed),undefined);assert.equal(blocked(evidence.seed),false);
  assertPassiveNavigation({url:A,finalUrl:page.url(),requests:server.requests},base);
  const front=Date.now();await page.bringToFront();
  await shown(A);await page.evaluate(()=>{document.querySelector('#draft').value='retained A';});
  const originalA=evidence.originalA=await shown(A);
  evidence.initial=await upgradeUntil(snapshot,s=>owners(s).includes(dailyKey)&&!!deadline(s),'initial native deadline');
  assertResumedBudget(evidence.seed,evidence.initial,front);
  evidence.identityBefore={...await nativeIdentity(),id:e.id,version:evidence.initial.version};
  assert.equal(evidence.initial.version,evidence.from);
  // Deliberate short observed foreground interval before the real navigation.
  await delay(2400);const leaveMark=mark(),leaveStarted=Date.now();
  await page.goto(B);
  const originalB=evidence.originalB=await shown(B);
  const hide=originalB.events.findLast(x=>x.type==='pagehide'&&x.token===originalA.token);
  assert.ok(hide?.trusted&&hide.persisted,'A entered BFCache before the update fork');
  const frozen=evidence.frozen=await pause(evidence.initial,leaveMark,leaveStarted);
  await hold('frozen-before-fork',frozen.paused,frozen.mark,1800);
  if(update) {
    const installed=async()=>{
      const records=await manager.evaluate(async()=>{
        const values=await chrome.developerPrivate.getExtensionsInfo({includeDisabled:true,includeTerminated:true});
        return values.map(({id,path,version,location,state})=>({id,path,version,location,state}));
      });
      const matches=records.filter(r=>r.id===e.id||r.path===stable);
      assert.ok(matches.length<=1,'one installed extension at the original unpacked path');
      return matches[0]??null;
    };
    const identityOf=async version=>{
      const record=await upgradeUntil(installed,r=>r?.version===version&&r.state==='ENABLED','native WebUI installed version '+version);
      assert.equal(record.id,e.id);assert.equal(record.path,stable);assert.equal(record.location,'UNPACKED');
      return {...await nativeIdentity(),...record};
    };
    let before=await identityOf(evidence.from);
    for(const key of ['pid','profile','id','version'])assert.equal(before[key],evidence.identityBefore[key]);
    const expectedPreviousVersions=[];
    let previousObservedAt=null;
    evidence.frozenGets={A:gets(A),B:gets(B)};
    evidence.updateWatermark=mark();
    for(const [index,target] of stages.entries()) {
      const stage=path.join(root,'next-runtime-'+index);
      await mkdir(stage);
      for(const name of runtimePaths)await cp(path.join(target.source,name),path.join(stage,name),{recursive:true});
      // The WebUI is an existing inactive tab. Observe browser registry and
      // ActivityLog only; do NOT acquire/evaluate or message the worker here.
      assert.equal(await manager.evaluate(()=>document.visibilityState),'hidden','update manager is a background tab');
      noViews();
      const previousWorkers=e.context.serviceWorkers().filter(w=>new URL(w.url()).host===e.id);
      const hop={before,toVersion:target.manifest.version,pinnedCommit:target.receipt?.commit??null,
        archiveSha256:target.receipt?.sha256??null,watermark:mark(),startedAt:Date.now()};
      evidence.upgradeHops.push(hop);
      if(index===0)evidence.updateStarted=hop.startedAt;
      expectedPreviousVersions.push(before.version);
      await rename(stable,path.join(root,'previous-runtime-'+index));await rename(stage,stable);
      // One native reload per version, never retry a mutating operation.
      await manager.evaluate(id=>new Promise((resolve,reject)=>{
        chrome.developerPrivate.reload(id,{failQuietly:false},()=>{
          const error=chrome.runtime.lastError;error?reject(new Error(error.message)):resolve();
        });
      }),e.id);
      await upgradeUntil(()=>previousWorkers.some(w=>e.context.serviceWorkers().includes(w)),present=>!present,'previous workers unloaded');
      e.manifest=target.manifest;e.worker=null;
      const updates=()=>nativeUpdateReceipts(events(evidence.updateWatermark));
      hop.events=await upgradeUntil(updates,v=>v.length>=expectedPreviousVersions.length,'native onInstalled update hop '+(index+1));
      hop.after=await identityOf(target.manifest.version);
      hop.observedAt=Date.now();
      assertUpgradeHop({...hop,expectedPreviousVersions,previousObservedAt});
      evidence.updateEvents=hop.events;evidence.updateObserved=hop.observedAt;
      const retainedB=hop.retainedB=await shown(B);
      assert.equal(retainedB.token,originalB.token);assert.equal(retainedB.timeOrigin,originalB.timeOrigin);
      assert.equal(retainedB.draft,originalB.draft);
      hop.gets={A:gets(A),B:gets(B)};
      assert.deepEqual(hop.gets,evidence.frozenGets,'neither fixture document requested during installation');
      noViews();
      // ActivityLog records requests rather than commit receipts; cumulative
      // hidden writes plus the final durable snapshot and HTTP gates close it.
      assertHiddenActivity(frozen.paused,events(frozen.mark));
      hop.frozenSpentMs=spentMs(frozen.paused);
      hop.activityThrough=mark();
      before=hop.after;previousObservedAt=hop.observedAt;
      if(index<stages.length-1) {
        await hold('frozen-between-updates',frozen.paused,frozen.mark,3000);
        assert.deepEqual(updates(),evidence.updateEvents,'no extra receipt between installations');
        assert.equal(gets(A),evidence.frozenGets.A);assert.equal(gets(B),evidence.frozenGets.B);
        const retained=await shown(B);
        assert.equal(retained.token,originalB.token);assert.equal(retained.timeOrigin,originalB.timeOrigin);
      }
    }
  }
  const backMark=await hold('frozen-after-fork',frozen.paused,frozen.mark,3000);
  if(update) {
    assert.deepEqual(nativeUpdateReceipts(events(evidence.updateWatermark)),evidence.updateEvents,'no late duplicate update receipt');
    assert.equal(gets(A),evidence.frozenGets.A);assert.equal(gets(B),evidence.frozenGets.B);
  }
  const back=await traverse('back',A,originalA,update);
  evidence.firstBackOutcome=back.outcome;
  const res1=evidence.firstResume=await resume(frozen.paused,backMark,back.started);
  await delay(1600);const forwardMark=mark();
  const forward=await traverse('forward',B,originalB);
  const frozen2=evidence.secondFrozen=await pause(res1.resumed,forwardMark,forward.started);
  const secondMark=await hold('frozen-on-forward',frozen2.paused,frozen2.mark,1500);
  const back2=await traverse('back',A,back.result);
  const res2=evidence.secondResume=await resume(frozen2.paused,secondMark,back2.started);
  await delay(1600);const hideMark=mark(),hideStarted=Date.now();await keeper.bringToFront();
  const hiddenDoc=evidence.hiddenDocument=await upgradeUntil(readHistory,d=>d?.visibility==='hidden','native tab hide after restore');
  assert.equal(hiddenDoc.token,back2.result.token);
  const hiddenEvent=hiddenDoc.events.findLast(x=>x.type==='visibilitychange'&&x.token===hiddenDoc.token);
  assert.ok(hiddenEvent?.trusted&&hiddenEvent.visibility==='hidden'&&hiddenEvent.at>=hideStarted);
  const hidden=evidence.hidden=await pause(res2.resumed,hideMark,hideStarted);
  const finalMark=await hold('hidden-after-restore',hidden.paused,hidden.mark,1500);
  const showStarted=Date.now();await page.bringToFront();
  const shownDoc=evidence.shownDocument=await shown(A);
  const visibleEvent=shownDoc.events.findLast(x=>x.type==='visibilitychange'&&x.token===shownDoc.token);
  assert.ok(visibleEvent?.trusted&&visibleEvent.visibility==='visible'&&visibleEvent.at>=showStarted);
  assert.equal(shownDoc.token,hiddenDoc.token);
  const final=evidence.finalResume=await resume(hidden.paused,finalMark,showStarted);
  assert.ok(!page.isClosed());
  const finished=await upgradeUntil(()=>{
    const trace=events(finalMark),adds=dnrAdds(trace);
    if(adds.length)assert.ok(deliveries(trace).length&&adds.every(v=>v.sequence>deliveries(trace)[0].sequence),'no premature blocking');
    return trace;
  },trace=>{const adds=dnrAdds(trace);return adds.length&&clears(trace).some(v=>v.sequence>adds.at(-1).sequence);},
  'native alarm, exhaustion and awaited DNR sync',Math.max(0,final.due-Date.now())+15000);
  evidence.expiry=finished;assertNaturalExhaustion(finished,final.due);
  const spentAtExpiry=assertVisibleActivity(hidden.paused,finished.filter(v=>v.sequence>=final.resumed.event.sequence),showStarted);
  // Native requests are not commit receipts. First, independently verify
  // real network enforcement (the exhausted target is allowed to close).
  const observe=async(url,reason)=>{
    const p=await e.newPage(url),observation={url,finalUrl:p.url(),requests:server.requests.filter(r=>r.url===url)};
    assertPassiveNavigation(observation,base,reason,encodeURIComponent(A));return observation;
  };
  evidence.firstBlocked=await observe(A+'?after-expiry=1','daily_limit');
  evidence.firstAllowed=await observe(server.origin+'/cache/history/daily-control',null);
  assertPassiveNavigation({...evidence.firstBlocked,requests:server.requests},base,'daily_limit',encodeURIComponent(A));
  const selected=await extensionWorker(e.context,manifest);assert.equal(selected.identity.id,e.id);e.worker=selected.worker;
  evidence.after=await snapshot();evidence.identityAfter={...await nativeIdentity(),id:evidence.after.id,version:evidence.after.version};
  for(const key of ['pid','profile','id'])assert.equal(evidence.identityAfter[key],evidence.identityBefore[key]);
  assert.equal(evidence.after.version,manifest.version);
  assert.equal(evidence.after.dailyRuleUsage.date,hidden.paused.dailyRuleUsage.date);
  assert.ok(spentMs(evidence.after)>=Math.max(dailyBudgetMs,spentAtExpiry),'durable budget confirms native writes');
  assert.ok(spentMs(evidence.after)-spentMs(hidden.paused)<=evidence.after.now-showStarted);
  assert.equal(blocked(evidence.after),true);assert.equal(deadline(evidence.after),undefined);
  assert.equal(deliveries(events(leaveMark)).length,1,'one deadline across the complete native history scenario');
  if(update)assert.deepEqual(nativeUpdateReceipts(events(evidence.updateWatermark)),evidence.updateEvents,
    'no late duplicate native update receipt after enforcement');
}

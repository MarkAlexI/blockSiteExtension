import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyHistory, assertPausedSegment, pausedReceipt, resumedReceipt, nativeUpdateReceipts, assertUpgradeHop } from '../e2e/daily-limit-bfcache-evidence.mjs';
import { dailyKey } from '../e2e/daily-limit-upgrade-evidence.mjs';

const original = {path:'/a', token:'a', timeOrigin:123, draft:'retained'};
const restored = () => ({...original, visibility:'visible', focused:true,
  events:[{path:'/a',type:'pageshow',token:'a',persisted:true,trusted:true}]});
test('genuine BFCache needs document identity, trusted persisted pageshow and no new GET', () =>
  assert.equal(classifyHistory(original,restored(),1,1),'BFCACHE_RESTORE'));
for (const [name,mutate,gets] of [
  ['lost token', d=>{d.token='b';d.events[0].token='b';},1],
  ['changed timeOrigin', d=>{d.timeOrigin++;},1],
  ['lost draft', d=>{d.draft='';},1],
  ['synthetic pageshow', d=>{d.events[0].trusted=false;},1],
  ['non-persisted pageshow', d=>{d.events[0].persisted=false;},1],
  ['wrong page', d=>{d.path='/b';},1],
  ['hidden page', d=>{d.visibility='hidden';},1],
  ['unfocused page', d=>{d.focused=false;},1],
  ['new origin GET', ()=>{},2],
]) test('BFCache oracle rejects '+name, () => {
  const after=restored();mutate(after);
  assert.throws(()=>classifyHistory(original,after,1,gets));
});
test('real update eviction is fresh even with an HTTP cache hit, never a restore', () => {
  const fresh=restored();fresh.token='b';fresh.timeOrigin++;fresh.draft='';
  Object.assign(fresh.events[0],{token:'b',persisted:false});
  assert.throws(()=>classifyHistory(original,fresh,1,1));
  assert.equal(classifyHistory(original,fresh,1,1,{allowEviction:true}),'FRESH_DOCUMENT_AFTER_UPDATE');
  fresh.timeOrigin=original.timeOrigin;
  assert.throws(()=>classifyHistory(original,fresh,1,1,{allowEviction:true}));
});
const active = () => ({at:10000,alarms:[{name:'daily_limit_deadline'}],dnr:[],
  dailyRuleUsage:{version:2,date:'2026-12-31',usageSeconds:{[dailyKey]:40},
    usageRemaindersMs:{[dailyKey]:417},lastSample:{timestamp:10000,assignmentKeys:[dailyKey]}}});
const paused = () => {
  const s=active();s.at=12000;s.alarms=[];
  s.dailyRuleUsage.usageSeconds[dailyKey]=42;
  s.dailyRuleUsage.lastSample={timestamp:12000,assignmentKeys:[]};
  return s;
};
test('paused segment accounts for observed runnable time',()=>assertPausedSegment(active(),paused(),11800));
for (const [name,mutate] of [
  ['one millisecond overcharge',s=>s.dailyRuleUsage.usageRemaindersMs[dailyKey]++],
  ['missing charge',s=>s.dailyRuleUsage.usageSeconds[dailyKey]--],
  ['stale owner',s=>s.dailyRuleUsage.lastSample.assignmentKeys=[dailyKey]],
  ['changed day',s=>s.dailyRuleUsage.date='2027-01-01'],
]) test('paused segment rejects '+name,()=>{
  const s=paused();mutate(s);
  if(name==='missing charge')s.dailyRuleUsage.usageRemaindersMs[dailyKey]--;
  assert.throws(()=>assertPausedSegment(active(),s,11800));
});

const event=(sequence,at,api,args)=>({sequence,at,api,args,category:'api_call'});
const write=(s,sequence)=>event(sequence,s.dailyRuleUsage.lastSample.timestamp,'storage.set',['local',{dailyRuleUsage:s.dailyRuleUsage}]);
const clear=()=>event(2,12001,'alarms.clear',['daily_limit_deadline']);
test('native pause requires a write and a subsequent alarm clear',()=>{
  assert.equal(pausedReceipt([write(paused(),1)]),null);
  assert.equal(pausedReceipt([clear(),write(paused(),3)]),null);
  assert.equal(pausedReceipt([write(paused(),1),clear()]).paused.dailyRuleUsage.lastSample.timestamp,12000);
});
const restoredBudget=()=>{const s=paused();s.dailyRuleUsage.lastSample={timestamp:15000,assignmentKeys:[dailyKey]};return s;};
const creation=()=>event(4,15001,'alarms.create',['daily_limit_deadline',{when:32583}]);
const resumeTrace=()=>[write(paused(),1),clear(),write(restoredBudget(),3),creation()];
test('native resume requires a new owner and a matching future deadline',()=>{
  const before=paused();
  assert.equal(resumedReceipt(resumeTrace(),before,14990).due,32583);
  assert.equal(resumedReceipt(resumeTrace().slice(0,-1),before,14990),null);
  assert.equal(resumedReceipt(resumeTrace(),before,15001),null);
});
for(const [name,mutate] of [
  ['hidden-time overcharge',t=>{t[0].args[1].dailyRuleUsage.usageRemaindersMs[dailyKey]++;}],
  ['expired deadline',t=>{t[3].args[1].when=14000;}],
  ['wrong remainder deadline',t=>{t[3].args[1].when+=3500;}],
  ['early alarm creation',t=>{t[1]=event(2,12001,'alarms.create',['daily_limit_deadline',{when:30000}]);}],
  ['budget rollback',t=>{t[2].args[1].dailyRuleUsage.usageRemaindersMs[dailyKey]--;}]
]) test('native resume oracle rejects '+name,()=>{
  const trace=resumeTrace();mutate(trace);assert.throws(()=>resumedReceipt(trace,paused(),14990));
});

const installedId='a'.repeat(32);
const registry=version=>({id:installedId,pid:1234,profile:'/tmp/profile',path:'/tmp/runtime',
  location:'UNPACKED',state:'ENABLED',version});
const delivery=(sequence,at,previousVersion,reason='update')=>({sequence,at,extensionId:installedId,
  category:'api_event_callback',api:'runtime.onInstalled',args:[{reason,previousVersion}]});
const twoReceipts=()=>nativeUpdateReceipts([delivery(11,1100,'5.8.0'),delivery(21,5100,'5.8.1')]);
const firstHop=()=>({before:registry('5.8.0'),after:registry('5.8.1'),events:twoReceipts().slice(0,1),
  expectedPreviousVersions:['5.8.0'],toVersion:'5.8.1',watermark:10,startedAt:1000,observedAt:1200});
const secondHop=()=>({before:registry('5.8.1'),after:registry('5.8.2'),events:twoReceipts(),
  expectedPreviousVersions:['5.8.0','5.8.1'],toVersion:'5.8.2',
  watermark:20,startedAt:5000,observedAt:5200,previousObservedAt:1200});
test('native receipt extraction excludes calls and unrelated callbacks, but retains bad install reasons for rejection',()=>{
  const good=delivery(11,1100,'5.8.0');
  const fake={...good,category:'api_call'};
  const other={...good,api:'tabs.onUpdated'};
  const reinstall=delivery(12,1150,undefined,'install');
  assert.deepEqual(nativeUpdateReceipts([fake,good,other,reinstall]),[
    {sequence:11,at:1100,extensionId:installedId,details:{reason:'update',previousVersion:'5.8.0'}},
    {sequence:12,at:1150,extensionId:installedId,details:{reason:'install',previousVersion:undefined}}]);
});
test('successive native update hops require ordered cumulative receipts and an independently installed version',()=>{
  assertUpgradeHop(firstHop());
  assertUpgradeHop(secondHop());
});
for(const [name,mutate] of [
  ['missing first hop',h=>h.events.shift()],
  ['missing second hop',h=>h.events.pop()],
  ['duplicate earlier receipt',h=>h.events.splice(1,0,h.events[0])],
  ['late duplicate receipt',h=>h.events.push({...h.events[1],sequence:22,at:5150})],
  ['prior version mismatch',h=>h.events[1].details.previousVersion='5.8.0'],
  ['fresh install',h=>h.events[1].details.reason='install'],
  ['wrong receipt extension',h=>h.events[1].extensionId='b'.repeat(32)],
  ['wrong order',h=>h.events.reverse()],
  ['reused native sequence',h=>h.events[1].sequence=h.events[0].sequence],
  ['second receipt before watermark',h=>h.events[1].sequence=19],
  ['first receipt after second watermark',h=>h.events[0].sequence=21],
  ['second receipt predates install',h=>h.events[1].at=4999],
  ['second receipt after observation',h=>h.events[1].at=5201],
  ['next install overlaps previous observation',h=>h.previousObservedAt=5001],
  ['wrong installed version',h=>h.after.version='5.8.1'],
  ['wrong starting version',h=>h.before.version='5.8.0'],
  ['different browser process',h=>h.after.pid++],
  ['different profile',h=>h.after.profile='/tmp/new-profile'],
  ['different installed ID',h=>h.after.id='b'.repeat(32)],
  ['different native install path',h=>h.after.path='/tmp/new-runtime'],
  ['not an unpacked extension',h=>{h.before.location='FROM_STORE';h.after.location='FROM_STORE';}],
  ['disabled extension',h=>{h.before.state='DISABLED';h.after.state='DISABLED';}],
  ['unobserved process',h=>{h.before.pid=0;h.after.pid=0;}]
]) test('chained update oracle rejects '+name,()=>{
  const hop=secondHop();mutate(hop);assert.throws(()=>assertUpgradeHop(hop));
});

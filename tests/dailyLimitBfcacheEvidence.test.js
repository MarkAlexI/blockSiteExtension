import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyHistory, assertPausedSegment, pausedReceipt, resumedReceipt } from '../e2e/daily-limit-bfcache-evidence.mjs';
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

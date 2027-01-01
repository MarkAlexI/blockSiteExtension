import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dailyKey,spentMs,assertHiddenActivity,assertResumedBudget,assertNativeDeadline,assertVisibleActivity,
  assertNaturalExhaustion,assertRetainedDocument,assertActiveDeadline,activeExpiryClosure} from '../e2e/daily-limit-upgrade-evidence.mjs';

const usage=()=>({version:2,date:'2026-12-31',usageSeconds:{[dailyKey]:43},
  usageRemaindersMs:{[dailyKey]:417},lastSample:{timestamp:90000,assignmentKeys:[]}});
const paused=()=>({dailyRuleUsage:usage()});
const resumed=()=>({dailyRuleUsage:{...usage(),lastSample:{timestamp:100000,assignmentKeys:[dailyKey]}}});
const event=(sequence,at,api,args,category='api_call')=>({sequence,at,api,args,category,count:0});
const write=(u=usage(),sequence=1,at=92000)=>event(sequence,at,'storage.set',['local',{dailyRuleUsage:u}]);
const create=()=>event(2,100100,'alarms.create',['daily_limit_deadline',{when:116583}]);
const deliver=()=>event(3,116800,'alarms.onAlarm',[{name:'daily_limit_deadline',scheduledTime:116583}],'api_event_callback');
const add=()=>event(5,116801,'declarativeNetRequest.updateDynamicRules',[{addRules:[{id:751}]}]);
const clear=()=>event(6,116810,'alarms.clear',['daily_limit_deadline']);
const exhaustion=()=>[create(),deliver(),write({...usage(),usageSeconds:{[dailyKey]:60}},4,116800),add(),clear()];

test('hidden upgrade oracle accepts unchanged local write, no hidden deadline, and genuine resumed deadline trace',()=>{
  assert.equal(spentMs(paused()),43417);
  assertHiddenActivity(paused(),[write()]);
  assertHiddenActivity(paused(),[]);
  assertResumedBudget(paused(),resumed(),99900);
  const due=assertNativeDeadline(resumed(),create());
  assert.equal(due,116583);
  assertNaturalExhaustion(exhaustion(),due);
});
for(const [name,mutate] of [
  ['reset',u=>u.usageSeconds[dailyKey]=0],
  ['hidden charge',u=>u.usageSeconds[dailyKey]+=6],
  ['lost millisecond',u=>u.usageRemaindersMs[dailyKey]--],
  ['wrong date',u=>u.date='2027-01-01'],
  ['stale owner',u=>u.lastSample.assignmentKeys=[dailyKey]]
])test('hidden native write oracle rejects '+name,()=>{
  const u=usage();mutate(u);
  assert.throws(()=>assertHiddenActivity(paused(),[write(u)]));
});
for(const [name,e] of [
  ['spurious creation',create()],['hidden delivery',deliver()],['premature DNR',add()],
  ['local clear',event(1,92000,'storage.clear',['local'])],
  ['local remove',event(1,92000,'storage.remove',['local',['dailyRuleUsage']])]
])test('hidden native activity oracle rejects '+name,()=>assert.throws(()=>assertHiddenActivity(paused(),[e])));
for(const [name,mutate] of [
  ['lost fraction',s=>s.dailyRuleUsage.usageRemaindersMs[dailyKey]--],
  ['downtime charge',s=>s.dailyRuleUsage.usageSeconds[dailyKey]+=6],
  ['stale sample',s=>s.dailyRuleUsage.lastSample.timestamp=90000],
  ['wrong owner',s=>s.dailyRuleUsage.lastSample.assignmentKeys=['752:general']]
])test('resume oracle rejects '+name,()=>{
  const s=resumed();mutate(s);
  assert.throws(()=>assertResumedBudget(paused(),s,99900));
});
test('deadline oracle rejects early or late target',()=>{
  const c=create();c.args[1].when-=6000;
  assert.throws(()=>assertNativeDeadline(resumed(),c));
});
for(const [name,mutate] of [
  ['missing native callback',a=>a.splice(1,1)],
  ['duplicate callback',a=>a.push(deliver())],
  ['wrong deadline',a=>a[1].args[0].scheduledTime-=6000],
  ['DNR before callback',a=>a[3].sequence=1],
  ['missing exhaustion write',a=>a.splice(2,1)],
  ['missing DNR completion fence',a=>a.pop()]
])test('natural exhaustion oracle rejects '+name,()=>{
  const events=exhaustion();mutate(events);
  assert.throws(()=>assertNaturalExhaustion(events,116583));
});
test('document oracle detects reload even when marker matches',()=>{
  const doc={url:'http://example.test/',timeOrigin:123,marker:'same-document',value:'retained input',visibility:'visible'};
  assertRetainedDocument(doc,{...doc,visibility:'hidden'},'hidden');
  assert.throws(()=>assertRetainedDocument(doc,{...doc,timeOrigin:124},'visible'));
  assert.throws(()=>assertRetainedDocument(doc,{...doc,value:''},'visible'));
});

test('visible activity checks every accounting write, not just the first resumed sample',()=>{
  const first=write(resumed().dailyRuleUsage,1,100000);
  const later=write({...resumed().dailyRuleUsage,usageSeconds:{[dailyKey]:45},
    lastSample:{timestamp:102000,assignmentKeys:[dailyKey]}},2,102010);
  assert.equal(assertVisibleActivity(paused(),[first,later],99900),45417);
  const inflated=structuredClone(later);inflated.args[1].dailyRuleUsage.usageSeconds[dailyKey]+=6;
  assert.throws(()=>assertVisibleActivity(paused(),[first,inflated],99900));
  const reset=structuredClone(later);reset.args[1].dailyRuleUsage.usageSeconds[dailyKey]=40;
  assert.throws(()=>assertVisibleActivity(paused(),[first,reset],99900));
});

test('active update oracle accepts surviving or correctly rearmed native deadlines',()=>{
  const before={...resumed(),alarms:[{name:'daily_limit_deadline',scheduledTime:116583}]};
  assert.equal(assertActiveDeadline(before,exhaustion().slice(1)),116583);
  assert.equal(assertActiveDeadline(before,[write(resumed().dailyRuleUsage,1,100000),...exhaustion()]),116583);
  assert.throws(()=>assertActiveDeadline(before,exhaustion()),/foreground accounting write/);
  assert.throws(()=>assertActiveDeadline(before,exhaustion().slice(2)),/one actual native deadline/);
  const shortened=resumed();shortened.dailyRuleUsage.usageSeconds[dailyKey]=50;
  const early=exhaustion();early[0].args[1].when=109583;
  assert.throws(()=>assertActiveDeadline(before,[write(shortened.dailyRuleUsage,1,100000),...early]),/shorten/);
  const reset=resumed();reset.dailyRuleUsage.usageSeconds[dailyKey]=33;
  const extended=exhaustion();extended[0].args[1].when=126583;
  assert.throws(()=>assertActiveDeadline(before,[write(reset.dailyRuleUsage,1,100000),...extended]),/grant more time/);
});

const target={id:70,windowId:4},survivorIds=[71,72];
const closeRequest=()=>event(6,116802,'tabs.remove',[['<arg_url>']]);
const removed=()=>event(7,116804,'tabs.onRemoved',[70,{windowId:4,isWindowClosing:false}],'api_event_callback');
const activated=()=>event(8,116805,'tabs.onActivated',[{tabId:71,windowId:4}],'api_event_callback');
const closeTrace=()=>[...exhaustion().slice(0,-1),closeRequest(),removed(),activated(),
  {...clear(),sequence:9}];
const closure=events=>activeExpiryClosure(events,target,survivorIds);

test('active expiry oracle permits the exact native tab to close only after deadline, exhaustion and DNR',()=>{
  const trace=closeTrace();
  for(let i=0;i<=trace.length;i++) {
    const partial=closure(trace.slice(0,i));
    assert.equal(Boolean(partial.request),i>=5);
    assert.equal(Boolean(partial.removal),i>=6);
  }
  const finished=closure(trace);
  assert.equal(finished.removal.args[0],target.id);
  assertNaturalExhaustion(trace,116583);
});

for(const [name,mutate] of [
  ['missing alarm',a=>a.splice(1,1)],
  ['premature DNR even before closure starts',a=>a.splice(1,a.length-1,add())],
  ['duplicate alarm',a=>a.push({...deliver(),sequence:10})],
  ['missing native exhaustion write',a=>a.splice(2,1)],
  ['early DNR',a=>a[3].sequence=2],
  ['missing DNR request',a=>a.splice(3,1)],
  ['premature removal request',a=>a[4].sequence=2],
  ['unsolicited removal',a=>a.splice(4,1)],
  ['wrong closed tab',a=>a[5].args[0]=71],
  ['wrong original window',a=>a[5].args[1].windowId=5],
  ['window closure',a=>a[5].args[1].isWindowClosing=true],
  ['duplicate removal',a=>a.push({...removed(),sequence:10})],
  ['premature activation',a=>a[6].sequence=2],
  ['unexpected successor',a=>a[6].args[0].tabId=99],
  ['premature focus change',a=>a.push(event(2,100003,'windows.onFocusChanged',[4],'api_event_callback'))],
  ['new tab',a=>a.push(event(2,100003,'tabs.onCreated',[{id:99}],'api_event_callback'))],
  ['replacement tab request',a=>a.push(event(2,100003,'tabs.create',[{}]))]
])test('active expiry closure oracle rejects '+name,()=>{
  const trace=closeTrace();mutate(trace);
  assert.throws(()=>closure(trace));
});

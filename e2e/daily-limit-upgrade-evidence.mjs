import assert from 'node:assert/strict';
import {nativeStorageWrite} from './native-activity.mjs';

export const dailyKey='751:general', dailyBudgetMs=60_000;
export const deadlineName='daily_limit_deadline';
export function spentMs(s) {
  const u=s.dailyRuleUsage;
  assert.equal(u.version,2);
  const seconds=u.usageSeconds[dailyKey],remainder=u.usageRemaindersMs?.[dailyKey]??0;
  assert.ok(Number.isSafeInteger(seconds)&&seconds>=0,'durable seconds');
  assert.ok(Number.isInteger(remainder)&&remainder>=0&&remainder<1000,'durable milliseconds');
  return 1000*seconds+remainder;
}
export const owners=s=>s.dailyRuleUsage.lastSample?.assignmentKeys??[];
export const deadline=s=>s.alarms.find(a=>a.name===deadlineName);
export const blocked=s=>s.dnr.some(r=>r.id===751);
export const dailyWrites=events=>events.flatMap(event=>{
  const write=nativeStorageWrite(event);
  return write?.area==='local'&&Object.hasOwn(write.values,'dailyRuleUsage')
    ? [{event,dailyRuleUsage:write.values.dailyRuleUsage}]:[];
});
const call=(event,api)=>event.category==='api_call'&&event.api===api;
export const creates=events=>events.filter(e=>call(e,'alarms.create')&&e.args?.[0]===deadlineName);
export const clears=events=>events.filter(e=>call(e,'alarms.clear')&&e.args?.[0]===deadlineName);
export const deliveries=events=>events.filter(e=>e.category==='api_event_callback'&&
  e.api==='alarms.onAlarm'&&e.args?.[0]?.name===deadlineName);
export const dnrAdds=events=>events.filter(e=>call(e,'declarativeNetRequest.updateDynamicRules')&&
  e.args?.[0]?.addRules?.some(r=>r.id===751));

export function assertHiddenActivity(before,events) {
  for(const s of dailyWrites(events)) {
    assert.equal(s.dailyRuleUsage.date,before.dailyRuleUsage.date);
    assert.equal(spentMs(s),spentMs(before),'hidden write must preserve exact milliseconds');
    assert.deepEqual(owners(s),[],'hidden write must not own an accounting segment');
  }
  for(const e of events) {
    if(e.category!=='api_call')continue;
    if((e.api==='storage.clear'&&e.args?.[0]==='local')||e.api==='storage.local.clear')
      assert.fail('local storage clear while hidden');
    if((e.api==='storage.remove'&&e.args?.[0]==='local')||e.api==='storage.local.remove') {
      const keys=e.api==='storage.remove'?e.args?.[1]:e.args?.[0];
      assert.ok(!(Array.isArray(keys)?keys:[keys]).includes('dailyRuleUsage'),'hidden removal of budget');
    }
  }
  assert.deepEqual(creates(events),[],'no hidden deadline creation');
  assert.deepEqual(deliveries(events),[],'no hidden deadline delivery');
  assert.deepEqual(dnrAdds(events),[],'no hidden DNR block request');
}

export function assertResumedBudget(before,after,frontStarted) {
  assert.equal(after.dailyRuleUsage.date,before.dailyRuleUsage.date);
  const delta=spentMs(after)-spentMs(before);
  const sample=after.dailyRuleUsage.lastSample;
  assert.deepEqual(owners(after),[dailyKey]);
  assert.ok(sample.timestamp>=frontStarted,'fresh foreground sample');
  assert.ok(delta>=0&&delta<=sample.timestamp-frontStarted,'resume must not charge hidden or update time');
  assert.ok(spentMs(after)<dailyBudgetMs,'positive remaining budget');
}
export function assertVisibleActivity(before,events,frontStarted) {
  const initial=spentMs(before);let previous=initial;
  for(const s of dailyWrites(events)) {
    assert.equal(s.dailyRuleUsage.date,before.dailyRuleUsage.date);
    const spent=spentMs(s),observedAt=s.dailyRuleUsage.lastSample?.timestamp??s.event.at;
    assert.ok(spent>=previous,'visible accounting cannot lose spent time');
    assert.ok(spent-initial<=Math.max(0,observedAt-frontStarted),'later updates cannot charge downtime either');
    previous=spent;
  }
  return previous;
}
export function assertNativeDeadline(resumed,creation) {
  const when=creation.args?.[1]?.when;
  assert.ok(Number.isFinite(when)&&when>creation.at,'future native deadline');
  assert.ok(Math.abs(when-(resumed.dailyRuleUsage.lastSample.timestamp+dailyBudgetMs-spentMs(resumed)))<1000,
    'deadline agrees with remaining milliseconds');
  return when;
}
export function assertNaturalExhaustion(events,due) {
  const alarms=deliveries(events),adds=dnrAdds(events),finished=clears(events);
  assert.equal(alarms.length,1,'one actual native deadline delivery');
  assert.ok(Math.abs(alarms[0].args[0].scheduledTime-due)<1000,'callback belongs to resumed deadline');
  assert.ok(alarms[0].at>=due-1000,'no premature alarm delivery');
  assert.ok(adds.length>0&&adds.every(e=>e.sequence>alarms[0].sequence&&e.at>=due-1000),
    'DNR block requested only after native deadline');
  assert.ok(dailyWrites(events).some(s=>s.event.sequence>alarms[0].sequence&&spentMs(s)>=dailyBudgetMs),
    'native exhaustion write');
  assert.ok(finished.some(e=>e.sequence>adds.at(-1).sequence),'sample passed the awaited DNR sync and cleared its deadline');
}
export function assertRetainedDocument(before,after,visibility) {
  for(const key of ['url','timeOrigin','marker','value'])assert.equal(after[key],before[key],'retained document: '+key);
  assert.equal(after.visibility,visibility);
}

// A surviving native deadline is allowed. A replacement deadline needs a
// corresponding foreground write and must preserve the remaining budget.
export function assertActiveDeadline(before,events) {
  const originalDue=deadline(before).scheduledTime;
  const alarms=deliveries(events);
  assert.equal(alarms.length,1,'one actual native deadline delivery');
  let due=originalDue;
  const writes=dailyWrites(events);
  for(const creation of creates(events).filter(v=>v.sequence<alarms[0].sequence)) {
    const preceding=writes.filter(v=>v.event.sequence<creation.sequence&&owners(v).includes(dailyKey)).at(-1);
    assert.ok(preceding,'rearmed deadline has a native foreground accounting write');
    due=assertNativeDeadline(preceding,creation);
    assert.ok(due>=originalDue-1000,'update cannot shorten the pre-existing budget');
    assert.ok(due<=originalDue+Math.max(0,preceding.dailyRuleUsage.lastSample.timestamp-before.dailyRuleUsage.lastSample.timestamp)+1000,
      'update cannot grant more time than the unobserved interval');
  }
  assertNaturalExhaustion(events,due);
  return due;
}

// Closing the exhausted matching tab is intentional. Accept only the exact
// target's native removal, causally after the real deadline, exhausted usage
// write and DNR addition. ActivityLog may redact tabs.remove arguments, so
// identify the removed tab from tabs.onRemoved and the live Page separately.
// A prefix can be inspected while CDP and native ActivityLog settle.
export function activeExpiryClosure(events,target,survivorIds) {
  const callbacks=api=>events.filter(e=>e.category==='api_event_callback'&&e.api===api);
  const requests=events.filter(e=>call(e,'tabs.remove'));
  const removals=callbacks('tabs.onRemoved');
  assert.ok(requests.length<=1,'only one native tab removal request');
  assert.ok(removals.length<=1,'only the exhausted matching tab may close');
  for(const api of ['tabs.onCreated','tabs.onReplaced','tabs.onDetached','tabs.onAttached'])
    assert.deepEqual(callbacks(api),[],'no tab topology change: '+api);
  assert.ok(!events.some(e=>call(e,'tabs.create')),'no replacement tab needed with surviving fixture tabs');
  const request=requests[0]??null,removal=removals[0]??null;
  const alarms=deliveries(events),adds=dnrAdds(events);
  assert.ok(alarms.length<=1,'no duplicate native deadline delivery');
  if(adds.length)assert.ok(alarms.length===1&&adds.every(e=>e.sequence>alarms[0].sequence),
    'no premature DNR request');
  if(request) {
    assert.equal(alarms.length,1,'tab closure requires one native deadline callback');
    assert.ok(adds.length>0&&adds.every(e=>e.sequence<request.sequence),
      'tab closure follows the deadline and DNR block request');
    assert.ok(dailyWrites(events).some(s=>s.event.sequence>alarms[0].sequence&&
      s.event.sequence<adds[0].sequence&&spentMs(s)>=dailyBudgetMs),'tab closure follows native exhaustion write');
  }
  if(removal) {
    assert.ok(request&&removal.sequence>request.sequence,'no unsolicited or premature tab removal');
    assert.equal(removal.args?.[0],target.id,'the exact exhausted native tab must close');
    assert.equal(removal.args?.[1]?.windowId,target.windowId,'the original browser window survives');
    assert.equal(removal.args?.[1]?.isWindowClosing,false,'must not close the fixture window');
  }
  for(const activation of callbacks('tabs.onActivated')) {
    assert.ok(request&&activation.sequence>request.sequence,'no foreground activation before enforcement');
    assert.ok(survivorIds.includes(activation.args?.[0]?.tabId)&&activation.args?.[0]?.windowId===target.windowId,
      'only a surviving fixture tab can be activated after enforcement');
  }
  for(const focus of callbacks('windows.onFocusChanged'))
    assert.ok(request&&focus.sequence>request.sequence,'no window focus change before enforcement');
  return {request,removal};
}

import assert from 'node:assert/strict';
import { requireStartupPeriodicAlarms } from './startup-gate-evidence.mjs';
import { nativeStorageWrite } from './native-activity.mjs';

// Read-only evaluation in the discovered MV3 worker. No packaged view,
// application message, initialization call or alarm repair is performed.
// CDP remains attached: this is process restoration, not idle-wake acceptance.
export async function readFocusRestartSnapshot() {
  return { ...await chrome.storage.local.get(['rules', 'ruleLists', 'activeRuleListId', 'rulesGeneration',
    'ruleRevisions', 'ruleListRevisions', 'dailyRuleUsage', 'pendingDailyUsageRemaps',
    'focusSession', 'statistics', '__bdFocusRestartMarker']),
  ...await chrome.storage.sync.get(['credentials', 'settings']),
  session: await chrome.storage.session.get('__bdFocusRestartSession'),
  globalMarker: globalThis.__bdFocusRestartGlobal ?? null,
  extensionId: chrome.runtime.id, baseUrl: chrome.runtime.getURL(''), at: Date.now(),
  alarms: await chrome.alarms.getAll(), dnr: await chrome.declarativeNetRequest.getDynamicRules() };
}

const stableKeys = ['extensionId', 'baseUrl', 'profile', '__bdFocusRestartMarker',
  'rules', 'ruleLists', 'activeRuleListId', 'rulesGeneration', 'ruleRevisions',
  'ruleListRevisions', 'pendingDailyUsageRemaps', 'settings'];
const credentials = state => Object.fromEntries(['isPro', 'licenseKey', 'installationDate', 'isLegacyUser']
  .map(key => [key, state.credentials[key]]));

export function requireFocusRestartState(before, state, { active, restarted = false } = {}) {
  for (const key of stableKeys) assert.deepEqual(state[key], before[key], key + ' survives without reseeding');
  assert.deepEqual(credentials(state), credentials(before), 'paid credentials survive process restoration');
  assert.ok(typeof state.__bdFocusRestartMarker === 'string' && state.__bdFocusRestartMarker,
    'durable identity marker is observed');
  assert.ok(Number.isInteger(state.processId) && state.processId > 0);
  if (restarted) {
    assert.notEqual(state.processId, before.processId, 'full browser process replacement');
    assert.deepEqual(state.session, {}, 'new browser session has no old session marker');
    assert.equal(state.globalMarker, null, 'new MV3 realm has no old global marker');
  }
  assert.deepEqual(state.dailyRuleUsage, before.dailyRuleUsage, 'exact inactive budgets, remainders and sample survive');
  requireStartupPeriodicAlarms(state.alarms);
  assert.deepEqual(state.alarms.map(alarm => alarm.name).sort(),
    ['check_pro_expiry', 'update_scheduled_rules', ...(active ? ['end_focus_session'] : [])].sort(),
    'complete conditional alarm inventory for this manual session');
  assert.deepEqual(state.dnr.map(rule => rule.id).sort((a, b) => a - b), active ? [21, 22, 23] : [23],
    'Focus-only rules track the session while Basic protection remains');
  const expectedDnr = structuredClone(before.dnr.filter(rule => active || rule.id === 23))
    .sort((a, b) => a.id - b.id);
  if (!active) {
    const url = new URL(expectedDnr[0].action.redirect.url);
    assert.equal(url.searchParams.get('reason'), 'focus');
    url.searchParams.set('reason', 'always');
    expectedDnr[0].action.redirect.url = url.href;
    // The production compiler ranks the remaining rules anew. This fixture
    // has one Basic rule after Focus, so its single-rule priority is 100.
    expectedDnr[0].priority = 100;
  }
  assert.deepEqual([...state.dnr].sort((a, b) => a.id - b.id), expectedDnr,
    'native rule conditions and redirect actions match the session phase');
  assert.equal(state.statistics.successfulFocusSessions,
    before.statistics.successfulFocusSessions + (active ? 0 : 1), 'one logical Focus completion');
  if (active) {
    assert.deepEqual(state.focusSession, before.focusSession, 'the original manual Hardcore session survives');
    assert.equal(state.focusSession.focusActive, true);
    assert.equal(state.focusSession.isHardcore, true);
    assert.equal(state.focusSession.focusMode, 'blacklist');
    assert.ok(state.at < before.focusSession.focusEndTime - 10_000,
      'active restoration must be observed unconditionally before the original deadline');
    assert.equal(state.alarms.find(alarm => alarm.name === 'end_focus_session').scheduledTime,
      before.focusSession.focusEndTime, 'completion alarm retains the exact original deadline');
  } else {
    assert.ok(state.at >= before.focusSession.focusEndTime, 'original deadline expires naturally');
    assert.equal(state.focusSession.focusActive, false);
    assert.equal(state.focusSession.isHardcore, false);
    assert.equal(state.focusSession.focusEndTime, 0);
  }
}

export function requireFocusRestartCycle(before, after, cycle) {
  assert.equal(cycle.profile, before.profile);
  assert.equal(after.profile, cycle.profile);
  assert.equal(cycle.before.pid, before.processId);
  assert.equal(cycle.exit.pid, before.processId);
  assert.equal(cycle.after.pid, after.processId);
  assert.notEqual(after.processId, before.processId, 'each restart uses a new owned process');
  assert.equal(cycle.exit.exitCode, 0, 'normal Browser.close exit');
  assert.equal(cycle.exit.signalCode, null, 'no forced termination');
  assert.ok(before.at <= cycle.exit.observedAt);
  assert.ok(cycle.launchedAt - cycle.exit.observedAt >= 8000, 'real closed-browser interval');
  assert.ok(after.at >= cycle.launchedAt, 'snapshot follows the owned relaunch');
  assert.deepEqual(after.extensionPages, [], 'no restored or newly opened extension UI before observation');
}

export function requireFocusRestartActivity(activity, extensionId) {
  assert.deepEqual(activity.errors, [], 'native ActivityLog parses without errors or overflow');
  assert.ok(activity.events.some(event => event.extensionId === extensionId &&
    event.category === 'api_call' && event.api === 'alarms.getAll'),
  'positive native ActivityLog control observes the read-only alarm inventory');
}

export function focusRestartDeliveries(activity) {
  return activity.events.filter(event => event.category === 'api_event_callback' &&
    event.api === 'alarms.onAlarm' && event.args?.[0]?.name === 'end_focus_session');
}

export function requireFocusRestartCompletion(before, completed, activity) {
  requireFocusRestartState(before, completed, { active: false, restarted: true });
  requireFocusRestartActivity(activity, before.extensionId);
  const deliveries = focusRestartDeliveries(activity);
  assert.equal(deliveries.length, 1, 'one genuine Chromium completion callback after restart');
  const event = deliveries[0];
  assert.equal(event.extensionId, before.extensionId);
  // Action::count_ is merged-record metadata and defaults to 0 for live
  // records. Cardinality comes from the callback records and saved statistic.
  assert.ok(event.count === 0 || event.count === 1, 'native action is raw or represents one stored record');
  assert.equal(event.args[0].scheduledTime, before.focusSession.focusEndTime);
  assert.ok(event.args[0].periodInMinutes == null, 'Focus completion is a one-shot native alarm');
  assert.ok(Number.isFinite(event.at) && event.at >= before.focusSession.focusEndTime - 1000,
    'native completion belongs to the original deadline');
}

// An expired stored session can be recovered by startup reconciliation before
// an old alarm callback arrives. Count the saved transition, not a prescribed
// ordering of onStartup and onAlarm. Both paths must remain idempotent.
export function requireFocusOfflineActivity(before, activity, { completion = true } = {}) {
  requireFocusRestartActivity(activity, before.extensionId);
  const writes = activity.events.filter(event => {
    const write = nativeStorageWrite(event);
    return write?.area === 'local' && Object.hasOwn(write.values, 'focusSession');
  });
  assert.equal(writes.length, completion ? 1 : 0, 'one recovery write, no second-process replay or transient reactivation');
  for (const event of writes) {
    assert.equal(event.extensionId, before.extensionId);
    assert.ok(event.count === 0 || event.count === 1, 'unmerged native recovery write');
    assert.ok(Number.isFinite(event.at) && event.at >= before.focusSession.focusEndTime,
      'recovery write follows the original deadline');
    assert.deepEqual(nativeStorageWrite(event).values.focusSession,
      { focusActive: false, focusEndTime: 0, isHardcore: false, focusMode: 'blacklist' },
      'the only native Focus write is the complete inactive state');
  }
  const callbacks = focusRestartDeliveries(activity);
  assert.ok(callbacks.length <= (completion ? 1 : 0), 'no duplicate or replayed completion callback');
  for (const event of callbacks) {
    assert.equal(event.extensionId, before.extensionId);
    assert.ok(event.count === 0 || event.count === 1);
    assert.equal(event.args[0].scheduledTime, before.focusSession.focusEndTime);
    assert.ok(event.args[0].periodInMinutes == null, 'one-shot completion callback');
    assert.ok(Number.isFinite(event.at) && event.at >= before.focusSession.focusEndTime);
  }
}

export function requireFocusOfflineRecovery(before, restored, cycle, activity) {
  requireFocusRestartState(before, before, { active: true });
  requireFocusRestartState(before, restored, { active: false, restarted: true });
  requireFocusRestartCycle(before, restored, cycle);
  assert.ok(cycle.exit.observedAt < before.focusSession.focusEndTime,
    'owned browser fully exits while the original session is still active');
  assert.ok(cycle.launchedAt >= before.focusSession.focusEndTime + 1000,
    'the original deadline passes during the fully closed browser interval');
  requireFocusOfflineActivity(before, activity);
}

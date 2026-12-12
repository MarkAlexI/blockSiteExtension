import test from 'node:test';
import assert from 'node:assert/strict';
import { requireFocusRestartState, requireFocusRestartCompletion, requireFocusRestartCycle,
  requireFocusRestartActivity, focusRestartDeliveries } from '../e2e/focus-restart-evidence.mjs';
import { createDnrRuleFactory, assignDnrRulePriorities } from '../rules/dnrRuleFactory.js';
import { createNativeActivityLog } from '../e2e/native-activity.mjs';

// Constructed receipts validate the acceptance oracle, not native Chrome.
function receipt() {
  const before = { at: 1000, processId: 11, profile: '/owned', extensionId: 'owned', baseUrl: 'chrome-extension://owned/',
    __bdFocusRestartMarker: 'same-installation', globalMarker: 'same-installation',
    session: { __bdFocusRestartSession: 'same-installation' }, extensionPages: [],
    credentials: { isPro: true, licenseKey: 'fixture-key', installationDate: '2026-08-01', isLegacyUser: false },
    settings: { mode: 'normal', focusSessionSound: false },
    rules: [{ id: 21 }, { id: 22 }, { id: 23 }], ruleLists: [{ id: 'general' }, { id: 'list-1' }],
    activeRuleListId: 'general', rulesGeneration: 'saved', ruleRevisions: { 21: 'r' },
    ruleListRevisions: { general: 'g', 'list-1': 's' }, pendingDailyUsageRemaps: [],
    dailyRuleUsage: { version: 2, date: '2026-12-12', usageSeconds: { '21:general': 123, '21:list-1': 43 },
      usageRemaindersMs: { '21:general': 417, '21:list-1': 991 }, lastSample: null },
    focusSession: { focusActive: true, focusEndTime: 121000, isHardcore: true, focusMode: 'blacklist' },
    statistics: { successfulFocusSessions: 7 }, dnr: [21, 22, 23].map(id => ({ id, priority: 100,
      condition: { urlFilter: '||rule' + id + '.test', resourceTypes: ['main_frame'] },
      action: { type: 'redirect', redirect: { url: `chrome-extension://owned/blocked.html?url=rule${id}.test&reason=focus` } } })),
    alarms: [{ name: 'check_pro_expiry', periodInMinutes: 1440, scheduledTime: 30000 },
      { name: 'update_scheduled_rules', periodInMinutes: 1, scheduledTime: 60000 },
      { name: 'end_focus_session', scheduledTime: 121000 }] };
  const active = { ...structuredClone(before), at: 10000, processId: 22, session: {}, globalMarker: null };
  const completed = { ...structuredClone(active), at: 121500,
    focusSession: { focusActive: false, focusEndTime: 0, isHardcore: false, focusMode: 'blacklist' },
    statistics: { successfulFocusSessions: 8 }, dnr: structuredClone(active.dnr.filter(rule => rule.id === 23)),
    alarms: structuredClone(active.alarms.slice(0, 2)) };
  completed.dnr[0].action.redirect.url = 'chrome-extension://owned/blocked.html?url=rule23.test&reason=always';
  const activity = { errors: [], events: [
    { category: 'api_call', api: 'alarms.getAll', extensionId: 'owned', count: 1, at: 10001 },
    { category: 'api_event_callback', api: 'alarms.onAlarm', extensionId: 'owned', count: 1, at: 121001,
      args: [{ name: 'end_focus_session', scheduledTime: 121000, persistAcrossSessions: true }] }
  ] };
  const cycle = { profile: '/owned', before: { pid: 11 }, after: { pid: 22 },
    exit: { pid: 11, exitCode: 0, signalCode: null, observedAt: 1500 }, launchedAt: 9500 };
  return { before, active, completed, activity, cycle };
}

// Chromium Action::count_ starts at zero for live records. Parse the same
// native source/category/arguments format before exercising the Focus oracle.
// This is a stream model, not a newly executed native browser receipt.
function rawReceipt({ callbacks = 1, count = 0 } = {}) {
  const e = receipt(), id = 'a'.repeat(32);
  for (const state of [e.before, e.active, e.completed]) {
    state.extensionId = id; state.baseUrl = `chrome-extension://${id}/`;
    for (const rule of state.dnr) rule.action.redirect.url = rule.action.redirect.url.replace('owned', id);
  }
  const logger = createNativeActivityLog({ now: () => 121001 });
  const line = (category, api, args, value) =>
    `[12:34:1212/110424.785000:VERBOSE1:chrome/browser/extensions/activity_log/activity_log.cc:777] ACTION ID=-1 EXTENSION ID=${id} CATEGORY=${category} API=${api} ARGS=${JSON.stringify(args)} COUNT=${value}\n`;
  logger.push(line('api_call', 'alarms.getAll', [], 0));
  for (let i = 0; i < callbacks; i++) logger.push(line('api_event_callback', 'alarms.onAlarm',
    [{ name: 'end_focus_session', scheduledTime: e.before.focusSession.focusEndTime, persistAcrossSessions: true }], count));
  logger.finish(); e.activity = logger.snapshot(id);
  return e;
}

test('Chrome Focus oracle accepts a raw count-zero callback through the native stream parser', () => {
  const e = rawReceipt();
  assert.equal(focusRestartDeliveries(e.activity)[0].count, 0);
  requireFocusRestartCompletion(e.before, e.completed, e.activity);
});

for (const [name, options] of [
  ['two raw count-zero callbacks', { callbacks: 2 }],
  ['a merged count-two callback', { count: 2 }],
  ['no raw alarm despite a live inventory read', { callbacks: 0 }]
]) test('Chrome Focus oracle still rejects ' + name, () => {
  const e = rawReceipt(options);
  assert.throws(() => requireFocusRestartCompletion(e.before, e.completed, e.activity));
});

test('Chrome manual Focus acceptance requires active pre-UI process replacement and one native completion', () => {
  const e = receipt();
  requireFocusRestartCycle(e.before, e.active, e.cycle);
  requireFocusRestartState(e.before, e.active, { active: true, restarted: true });
  requireFocusRestartCompletion(e.before, e.completed, e.activity);
});

for (const [name, mutate] of [
  ['same browser process', e => { e.active.processId = e.before.processId; }],
  ['another profile', e => { e.active.profile = '/other'; }],
  ['another extension UUID', e => { e.active.baseUrl = 'chrome-extension://other/'; }],
  ['lost durable marker', e => { delete e.active.__bdFocusRestartMarker; }],
  ['surviving session marker', e => { e.active.session = structuredClone(e.before.session); }],
  ['surviving MV3 global', e => { e.active.globalMarker = e.before.globalMarker; }],
  ['lost paid credentials', e => { e.active.credentials.isPro = false; }],
  ['post-deadline false success', e => { e.active.at = e.before.focusSession.focusEndTime + 1; }],
  ['restarted Focus deadline', e => { e.active.focusSession.focusEndTime += 60000; }],
  ['postponed native deadline', e => { e.active.alarms[2].scheduledTime += 1000; }],
  ['missing completion alarm', e => { e.active.alarms.pop(); }],
  ['empty alarm inventory', e => { e.active.alarms = []; }],
  ['wrong periodic alarm', e => { e.active.alarms[1].periodInMinutes = 2; }],
  ['unrelated conditional alarm', e => { e.active.alarms.push({ name: 'daily_limit_deadline', scheduledTime: 200000 }); }],
  ['lost Hardcore protection', e => { e.active.focusSession.isHardcore = false; }],
  ['missing Focus DNR', e => { e.active.dnr.shift(); }],
  ['changed native rule action', e => { e.active.dnr[0].action.type = 'allow'; }],
  ['lost fractional budget', e => { e.active.dailyRuleUsage.usageRemaindersMs['21:general'] = 0; }],
  ['resumed inactive accounting', e => { e.active.dailyRuleUsage.lastSample = { assignmentKeys: ['21:general'], timestamp: 10000 }; }]
]) test('Chrome Focus restoration rejects ' + name, () => {
  const e = receipt(); mutate(e);
  assert.throws(() => requireFocusRestartState(e.before, e.active, { active: true, restarted: true }));
});

for (const [name, mutate] of [
  ['early completion', e => { e.completed.at = 120000; }],
  ['missing completion count', e => { e.completed.statistics.successfulFocusSessions--; }],
  ['duplicate completion count', e => { e.completed.statistics.successfulFocusSessions++; }],
  ['missing native callback', e => { e.activity.events.pop(); }],
  ['duplicate native callback', e => { e.activity.events.push(e.activity.events[1]); }],
  ['aggregated duplicate callbacks', e => { e.activity.events[1].count = 2; }],
  ['API call mislabeled as delivery', e => { e.activity.events[1].category = 'api_call'; }],
  ['delivery at a new deadline', e => { e.activity.events[1].args[0].scheduledTime += 60000; }],
  ['delivery from another extension', e => { e.activity.events[1].extensionId = 'other'; }],
  ['repeating completion alarm', e => { e.activity.events[1].args[0].periodInMinutes = 1; }],
  ['manufactured early delivery', e => { e.activity.events[1].at = 1; }],
  ['missing native log control', e => { e.activity.events.shift(); }],
  ['truncated native log', e => { e.activity.errors.push('Native activity history overflow'); }],
  ['lost Basic protection', e => { e.completed.dnr = []; }],
  ['stale Focus reason on Basic rule', e => { e.completed.dnr[0].action.redirect.url = e.before.dnr[2].action.redirect.url; }],
  ['stale multi-rule Basic priority', e => { e.completed.dnr[0].priority = 101; }],
  ['resurrected completion alarm', e => { e.completed.alarms.push(structuredClone(e.before.alarms[2])); }]
]) test('Chrome Focus completion rejects ' + name, () => {
  const e = receipt(); mutate(e);
  assert.throws(() => requireFocusRestartCompletion(e.before, e.completed, e.activity));
});

for (const [name, mutate] of [
  ['wrong owned PID', e => { e.cycle.after.pid++; }],
  ['another shutdown owner', e => { e.cycle.exit.pid++; }],
  ['abnormal exit', e => { e.cycle.exit.exitCode = 1; }],
  ['forced termination', e => { e.cycle.exit.signalCode = 'SIGKILL'; }],
  ['lost closed interval', e => { e.cycle.launchedAt = e.cycle.exit.observedAt + 1000; }],
  ['snapshot before relaunch', e => { e.active.at = e.cycle.launchedAt - 1; }],
  ['restored extension UI before observation', e => { e.active.extensionPages.push('chrome-extension://owned/index.html'); }]
]) test('Chrome process restart rejects ' + name, () => {
  const e = receipt(); mutate(e);
  assert.throws(() => requireFocusRestartCycle(e.before, e.active, e.cycle));
});

test('second Chrome process has a positive native read control and no replayed completion', () => {
  const e = receipt(); e.activity.events.pop();
  requireFocusRestartActivity(e.activity, e.before.extensionId);
  assert.deepEqual(focusRestartDeliveries(e.activity), []);
});

test('Chrome Focus oracle accepts real production DNR recompilation when only the Basic rule remains', () => {
  const e = receipt(), make = createDnrRuleFactory(file => 'chrome-extension://owned/' + file);
  e.before.dnr = assignDnrRulePriorities([
    make(21, 'unused-restart-budget.bd-e2e.test', '', 'focus'),
    make(22, 'startup-active.bd-e2e.test', '', 'focus'),
    make(23, 'startup-background.bd-e2e.test', '', 'focus')
  ]);
  e.active.dnr = structuredClone(e.before.dnr);
  e.completed.dnr = assignDnrRulePriorities([make(23, 'startup-background.bd-e2e.test', '', 'always')]);
  assert.equal(e.before.dnr.find(rule => rule.id === 23).priority, 101);
  assert.equal(e.completed.dnr[0].priority, 100);
  requireFocusRestartState(e.before, e.active, { active: true, restarted: true });
  requireFocusRestartCompletion(e.before, e.completed, e.activity);
});

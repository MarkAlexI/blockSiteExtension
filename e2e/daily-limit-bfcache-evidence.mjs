import assert from 'node:assert/strict';
import { spentMs, owners, dailyKey, dailyBudgetMs, clears, dailyWrites, assertHiddenActivity, assertResumedBudget, creates, assertNativeDeadline } from './daily-limit-upgrade-evidence.mjs';

// A navigation that happens to use the HTTP cache is not a BFCache restore.
// Eviction on a real extension update is a separate (non-restore) outcome.
export function classifyHistory(before, after, getsBefore, getsAfter, { allowEviction = false } = {}) {
  const show = after.events.findLast(event => event.type === 'pageshow' &&
    event.path === after.path && event.token === after.token);
  assert.equal(show?.trusted,true,'trusted pageshow for current document');
  assert.equal(after.path, before.path);
  assert.equal(after.visibility, 'visible');
  assert.equal(after.focused, true);
  if (show.persisted === true) {
    assert.equal(after.token, before.token, 'same document token');
    assert.equal(after.timeOrigin, before.timeOrigin, 'same performance time origin');
    assert.equal(after.draft, before.draft, 'retained page state');
    assert.equal(getsAfter, getsBefore, 'BFCache never requests the document again');
    return 'BFCACHE_RESTORE';
  }
  assert.ok(allowEviction, 'expected genuine BFCache restoration');
  assert.equal(show.persisted, false);
  assert.notEqual(after.token, before.token, 'eviction must create a new document');
  assert.notEqual(after.timeOrigin, before.timeOrigin, 'eviction must have a new time origin');
  return 'FRESH_DOCUMENT_AFTER_UPDATE';
}

// Requests are evidence of intended writes, not commits. Final storage and
// actual HTTP navigation independently confirm the accounting and enforcement.
export function assertPausedSegment(active, paused, leaveStarted) {
  const delta = spentMs(paused) - spentMs(active);
  const start = active.dailyRuleUsage.lastSample.timestamp;
  const end = paused.dailyRuleUsage.lastSample.timestamp;
  assert.equal(paused.dailyRuleUsage.date, active.dailyRuleUsage.date);
  assert.ok(leaveStarted >= start && end >= start, 'observed segment order');
  assert.ok(delta >= 1000 && delta >= leaveStarted-start-500, 'observed active interval is charged');
  assert.ok(delta <= end-start, 'no duplicate or unknown elapsed charge');
  assert.ok(spentMs(paused) < dailyBudgetMs, 'positive remainder');
  assert.deepEqual(owners(paused), []);
}
export function pausedReceipt(events) {
  const paused = dailyWrites(events).filter(w=>owners(w).length===0 && w.dailyRuleUsage.lastSample).at(-1);
  if (!paused) return null;
  const clear = clears(events).find(e=>e.sequence>paused.event.sequence);
  return clear ? {paused,clear} : null;
}
export function resumedReceipt(events, before, started) {
  const resumed=dailyWrites(events).find(w=>owners(w).includes(dailyKey) &&
    w.dailyRuleUsage.lastSample.timestamp>=started);
  if (!resumed) return null;
  const creation=creates(events).find(e=>e.sequence>resumed.event.sequence);
  if (!creation) return null;
  assertHiddenActivity(before,events.filter(e=>e.sequence<resumed.event.sequence));
  assertResumedBudget(before,resumed,started);
  return {resumed,creation,due:assertNativeDeadline(resumed,creation)};
}

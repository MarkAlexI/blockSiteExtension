import test from 'node:test';
import assert from 'node:assert/strict';
import { requireExhaustedBoundaryBudget, requireHistoryBoundaryEvidence } from '../e2e/navigation-boundary-evidence.mjs';

const budget = { listId: 'list-2', ruleId: 1093, key: '1093:list-2', seconds: 60 };
const prepared = () => ({ activeRuleListId: budget.listId, dailyRuleUsage: { usageSeconds: { [budget.key]: 60 } },
  rules: [{ id: 1093, assignments: [{ listId: budget.listId, blockingMode: 'daily_limit', dailyLimit: { minutes: 1 } }] }],
  dnr: [{ id: 1093 }] });

test('the site-worker probe rejects the observed CI setup loss instead of diagnosing it as failed blocking', () => {
  requireExhaustedBoundaryBudget(prepared(), budget);
  const lost = prepared(); lost.dailyRuleUsage.usageSeconds = {}; lost.dnr = [];
  assert.throws(() => requireExhaustedBoundaryBudget(lost, budget), /prepared exhausted budget/);
});

test('site-worker setup must also prove the active profile, assignment and native rule', () => {
  for (const change of [s => { s.activeRuleListId = 'general'; }, s => { s.rules[0].assignments[0].dailyLimit.minutes = 2; }, s => { s.dnr = []; }]) {
    const state = prepared(); change(state);
    assert.throws(() => requireExhaustedBoundaryBudget(state, budget));
  }
});

const history = protectedRestore => {
  const original = { token: 'actual-document', timeOrigin: 1234.5 };
  const event = persisted => ({ path: '/cache/history/a', persisted, ...original });
  const restored = event(true), url = 'http://127.0.0.1/cache/history/a';
  const blockedUrl = 'chrome-extension://own/blocked.html';
  return { original, positive: { url, document: { ...original }, last: restored }, url, blockedUrl,
    finalUrl: `${blockedUrl}?reason=always`, initialDocumentRequests: 1, finalDocumentRequests: 1,
    events: [event(false), restored, ...(protectedRestore ? [event(true)] : [])] };
};

test('a confirmed BFCache visit can be blocked before the protected pageshow or after a second real restore', () => {
  assert.deepEqual(requireHistoryBoundaryEvidence(history(false)), { positiveRestoreObserved: true,
    protectedRestoreObserved: false, protectedOutcome: 'blocked-before-pageshow' });
  assert.deepEqual(requireHistoryBoundaryEvidence(history(true)), { positiveRestoreObserved: true,
    protectedRestoreObserved: true, protectedOutcome: 'restored-then-blocked' });
});

test('ordinary history, reloaded identities, missing blocking and fresh network loads cannot pass as BFCache coverage', () => {
  for (const change of [
    e => { e.positive.last.persisted = false; }, e => { e.positive.document.token = 'new-document'; },
    e => { e.events[1].timeOrigin++; }, e => { e.events = [e.events[0]]; },
    e => { e.events.push({ ...e.events[0], token: 'reloaded' }); },
    e => { e.events.push({ ...e.events[1] }, { ...e.events[1] }); },
    e => { e.finalUrl = e.url; }, e => { e.finalDocumentRequests = 2; }
  ]) {
    const evidence = history(false); change(evidence);
    assert.throws(() => requireHistoryBoundaryEvidence(evidence));
  }
});

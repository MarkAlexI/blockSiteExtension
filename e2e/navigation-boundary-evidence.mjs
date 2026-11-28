import assert from 'node:assert/strict';

export function requireExhaustedBoundaryBudget(state, { listId, ruleId, key, seconds }) {
  assert.equal(state.activeRuleListId, listId, 'the exhausted-budget profile is active');
  assert.equal(state.dailyRuleUsage?.usageSeconds?.[key], seconds,
    'the prepared exhausted budget must survive setup before the protected navigation');
  assert.ok(state.rules.some(rule => rule.id === ruleId && rule.assignments.some(assignment =>
    assignment.listId === listId && assignment.blockingMode === 'daily_limit' &&
    assignment.dailyLimit.minutes * 60 === seconds)), 'the budget belongs to the intended Daily Limit');
  assert.ok(state.dnr.some(rule => rule.id === ruleId), 'the exhausted rule is installed before navigating');
}

export function requireHistoryBoundaryEvidence({ original, positive, events, url, blockedUrl, finalUrl,
  initialDocumentRequests, finalDocumentRequests }) {
  assert.equal(positive.url, url);
  assert.equal(positive.last?.persisted, true, 'positive control: a genuine BFCache restore is required');
  assert.equal(positive.last.path, new URL(url).pathname);
  assert.deepEqual(positive.document, original, 'positive control: the restored document identity is unchanged');
  assert.equal(positive.last.token, original.token);
  assert.equal(positive.last.timeOrigin, original.timeOrigin);
  const visits = events.filter(event => event.path === new URL(url).pathname);
  assert.ok(visits.length >= 2, 'the ledger retains the initial document and its positive-control restore');
  for (const event of visits) {
    assert.equal(event.token, original.token, 'the history document cannot silently reload');
    assert.equal(event.timeOrigin, original.timeOrigin);
  }
  assert.equal(visits[0].persisted, false, 'the ledger includes the original document load');
  const restores = visits.filter(event => event.persisted);
  assert.ok(restores.length === 1 || restores.length === 2, 'one positive restore and at most one protected restore');
  assert.equal(initialDocumentRequests, 1, 'positive control: one network document was cached');
  assert.equal(finalDocumentRequests, initialDocumentRequests, 'the protected return cannot fetch a fresh document');
  assert.ok(finalUrl.startsWith(blockedUrl), 'the protected return ends at the extension block page');
  // A native block can replace the history entry before its pageshow handler
  // runs. Do not demand that a successfully blocked document execute script.
  return { positiveRestoreObserved: true, protectedRestoreObserved: restores.length === 2,
    protectedOutcome: restores.length === 2 ? 'restored-then-blocked' : 'blocked-before-pageshow' };
}

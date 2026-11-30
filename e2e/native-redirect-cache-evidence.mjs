import assert from 'node:assert/strict';

export const cacheUsage = Object.freeze({
  usageSeconds: { '1089:general': 123, '1089:list-1': 43, '1082:list-1': 60, '1084:list-1': 60 },
  usageRemaindersMs: { '1089:general': 417, '1089:list-1': 991 }
});
export function requireCacheUsage(usage) {
  assert.deepEqual(usage.usageSeconds, cacheUsage.usageSeconds);
  assert.deepEqual(usage.usageRemaindersMs, cacheUsage.usageRemaindersMs);
  assert.equal(usage.lastSample, null, 'none of the allowed landing pages owns these unrelated/exhausted budgets');
}

// Passive CDP only. A redirect and its final response can share a requestId;
// retain their URLs rather than treating that ID as one immutable resource.
export function observeRedirectCache(cdp) {
  let phase = null;
  const current = new Map(), events = [];
  const record = value => events.push({ at: Date.now(), ...value });
  const handlers = {
    'Network.requestWillBeSent': e => {
      if (e.type !== 'Document') return;
      const old = current.get(e.requestId), owner = e.redirectResponse ? old?.phase ?? phase : phase;
      if (e.redirectResponse) record({ kind: 'redirect', phase: owner, requestId: e.requestId, response: e.redirectResponse });
      current.set(e.requestId, { phase: owner, url: e.request.url });
      record({ kind: 'request', phase: owner, requestId: e.requestId, url: e.request.url });
    },
    'Network.requestServedFromCache': e => {
      const old = current.get(e.requestId); if (old) record({ kind: 'cache', ...old, requestId: e.requestId });
    },
    'Network.responseReceived': e => {
      const old = current.get(e.requestId);
      if (old && e.type === 'Document') record({ kind: 'response', ...old, requestId: e.requestId, response: e.response });
    }
  };
  for (const [name, fn] of Object.entries(handlers)) cdp.on(name, fn);
  return { events, phase: value => { phase = value; },
    close() { for (const [name, fn] of Object.entries(handlers)) cdp.off(name, fn); } };
}
const stripHash = value => { const url = new URL(value); url.hash = ''; return url.href; };
export const hasCacheSignal = (events, phase) => events.some(e => e.phase === phase &&
  (e.kind === 'cache' || ['redirect', 'response'].includes(e.kind) && e.response.fromDiskCache === true));

export function requireWarmRedirectCache(e) {
  assert.deepEqual(e.cases.map(c => [c.entry.status, c.entry.mode]),
    [[301, 'always'], [301, 'daily_limit'], [302, 'always'], [302, 'daily_limit']]);
  for (const item of e.cases) {
    const { entry, before, cold, warm, blocked } = item;
    for (const state of [before, cold, warm, blocked]) requireCacheUsage(state.usage);
    assert.deepEqual(cold.hits, { redirect: 1, landing: 1 });
    assert.deepEqual(warm.hits, cold.hits, 'positive control: browser reused both cached responses without another server request');
    assert.deepEqual(blocked.hits, warm.hits, 'native DNR must block before contacting either cached URL');
    assert.equal(cold.document.href, entry.landingUrl); assert.equal(warm.document.href, entry.landingUrl);
    assert.equal(cold.document.token, warm.document.token, 'the actual cached HTML body was executed');
    assert.notEqual(cold.document.timeOrigin, warm.document.timeOrigin, 'a new document used HTTP cache, not BFCache');
    assert.equal(warm.document.pageshowPersisted, false); assert.equal(cold.document.pageshowPersisted, false);
    assert.ok(hasCacheSignal(item.network, 'warm'), 'native CDP cache reuse is required');
    for (const event of item.network) if (event.response) {
      assert.notEqual(event.response.fromServiceWorker, true); assert.notEqual(event.response.fromPrefetchCache, true);
    }
    const redirected = item.network.filter(x => x.kind === 'redirect' && x.phase === 'cold' &&
      stripHash(x.response.url) === stripHash(entry.sourceUrl));
    assert.equal(redirected.length, 1); assert.equal(redirected[0].response.status, entry.status);
    const url = new URL(blocked.url);
    assert.equal(url.protocol, 'chrome-extension:'); assert.equal(url.hostname, e.extensionId);
    assert.equal(url.pathname, '/blocked.html'); assert.equal(url.searchParams.get('reason'), entry.mode);
    assert.equal(blocked.allowedResourceCount, 0);
    assert.deepEqual(blocked.executed, [cold.document.token, warm.document.token], 'protected cached content never executed');
    assert.equal(cold.statistics.totalBlocked, before.statistics.totalBlocked);
    assert.equal(warm.statistics.totalBlocked, cold.statistics.totalBlocked);
    assert.equal(blocked.statistics.totalBlocked - warm.statistics.totalBlocked, 1);
    for (const state of [cold, warm, blocked]) {
      assert.equal(state.statistics.totalRedirects, before.statistics.totalRedirects);
      assert.equal(state.statistics.successfulFocusSessions, before.statistics.successfulFocusSessions);
    }
    assert.ok(blocked.installed.some(rule => rule.id === entry.ruleId && rule.action.type === 'redirect' &&
      rule.condition.resourceTypes.includes('main_frame')), 'the current rule is installed in native DNR');
  }
  for (const event of e.storageEvents) if (event.type === 'storage:local' && event.value.dailyRuleUsage) {
    requireCacheUsage(event.value.dailyRuleUsage.newValue);
  }
}

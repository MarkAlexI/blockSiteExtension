import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { get } from 'node:https';
import { startNativeRedirectCacheFixture } from '../e2e/native-redirect-cache-fixture.mjs';
import { createLoopbackTls } from '../e2e/loopback-tls.mjs';
import { createDnrUrlFilter } from '../rules/dnrRuleFactory.js';
import { cacheUsage, observeRedirectCache, hasCacheSignal, requireWarmRedirectCache } from '../e2e/native-redirect-cache-evidence.mjs';

test('native cache server uses owned TLS, cacheable 301/302 and landing bytes, and a noncacheable link document', async () => {
  const fixture = await startNativeRedirectCacheFixture();
  const fetch = url => new Promise((resolve, reject) => {
    const request = get(fixture.networkOrigin + new URL(url).pathname + new URL(url).search,
      { ca: fixture.ca, agent: false }, response => {
        let body = ''; response.on('data', c => { body += c; });
        response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body }));
      });
    request.once('error', reject);
  });
  try {
    assert.match(fixture.hostResolverRules, /^MAP redirect-cache\.bd-e2e\.test:443 127\.0\.0\.1:\d+, MAP \* ~NOTFOUND$/);
    const entries = [301, 302].flatMap(status => ['always', 'daily_limit'].map((mode, i) => fixture.createCase(status, mode, status + i)));
    const filters = entries.map(entry => createDnrUrlFilter(entry.sourceUrl.split('#')[0]));
    assert.equal(new Set(filters).size, 4, 'production normalization must not alias the four cases');
    for (const entry of entries) {
      const { status } = entry;
      const neutral = await fetch(entry.neutralUrl);
      assert.equal(neutral.headers['cache-control'], 'no-store'); assert.ok(neutral.body.includes(entry.sourceUrl));
      const redirect = await fetch(entry.sourceUrl);
      assert.equal(redirect.status, status); assert.equal(redirect.headers.location, entry.landingUrl);
      assert.equal(redirect.headers['cache-control'], 'private, max-age=300'); assert.ok(redirect.headers.etag);
      const a = await fetch(entry.landingUrl), b = await fetch(entry.landingUrl);
      assert.equal(a.status, 200); assert.equal(a.headers['cache-control'], 'private, max-age=300');
      assert.notEqual(a.headers.etag, b.headers.etag, 'separate network requests must not manufacture a reused body token');
      assert.ok(a.body.includes('window.__bdCacheVisit')); assert.ok(a.body.includes('pageshow'));
    }
    assert.ok(fixture.requests.every(r => r.encrypted && r.tlsProtocol.startsWith('TLS')));
  } finally { await fixture.close(); await fixture.close(); }
  for (const dnsNames of [['example.com\nIP:1.2.3.4'], ['example.com']]) {
    await assert.rejects(createLoopbackTls({ dnsNames }), /owned/);
  }
});

test('passive CDP observation keeps redirect URLs and late events on their original request phase', () => {
  const cdp = new EventEmitter(), probe = observeRedirectCache(cdp);
  probe.phase('cold');
  cdp.emit('Network.requestWillBeSent', { type: 'Document', requestId: 'one', request: { url: 'https://site.test/source' } });
  cdp.emit('Network.requestWillBeSent', { type: 'Document', requestId: 'one', request: { url: 'https://site.test/landing' },
    redirectResponse: { url: 'https://site.test/source', status: 301 } });
  probe.phase('warm');
  cdp.emit('Network.responseReceived', { type: 'Document', requestId: 'one', response: { url: 'https://site.test/landing' } });
  assert.equal(probe.events.at(-1).phase, 'cold');
  cdp.emit('Network.requestWillBeSent', { type: 'Document', requestId: 'two', request: { url: 'https://site.test/source' } });
  cdp.emit('Network.requestServedFromCache', { requestId: 'two' });
  assert.equal(probe.events.at(-1).url, 'https://site.test/source'); assert.equal(hasCacheSignal(probe.events, 'warm'), true);
  cdp.emit('Network.requestWillBeSent', { type: 'Document', requestId: 'two', request: { url: 'https://site.test/landing' },
    redirectResponse: { url: 'https://site.test/source', status: 301, fromDiskCache: true } });
  assert.equal(probe.events.at(-1).url, 'https://site.test/landing');
  const count = probe.events.length; probe.close(); cdp.emit('Network.requestServedFromCache', { requestId: 'two' });
  assert.equal(probe.events.length, count);
});

function model() {
  const usage = () => ({ ...structuredClone(cacheUsage), lastSample: null });
  return { extensionId: 'owned-addon', storageEvents: [{ type: 'storage:local', value: { dailyRuleUsage: { newValue: usage() } } }],
    cases: [301, 302].flatMap((status, i) => ['always', 'daily_limit'].map((mode, j) => {
      const ruleId = 1081 + i * 2 + j, sourceUrl = `https://cache.test/redirect/${ruleId}#entry%2Ffragment`,
        landingUrl = `https://cache.test/landing/${ruleId}#landing%2Ffragment`, token = `native-${ruleId}`;
      const state = () => ({ usage: usage(), statistics: { totalBlocked: 0, totalRedirects: 0, successfulFocusSessions: 0 } });
      return { entry: { status, mode, ruleId, sourceUrl, landingUrl }, before: state(),
        cold: { ...state(), hits: { redirect: 1, landing: 1 }, document: { href: landingUrl, token, timeOrigin: 1, pageshowPersisted: false } },
        warm: { ...state(), hits: { redirect: 1, landing: 1 }, document: { href: landingUrl, token, timeOrigin: 2, pageshowPersisted: false } },
        blocked: { ...state(), statistics: { totalBlocked: 1, totalRedirects: 0, successfulFocusSessions: 0 },
          url: `chrome-extension://owned-addon/blocked.html?reason=${mode}`, allowedResourceCount: 0, executed: [token, token],
          hits: { redirect: 1, landing: 1 },
          installed: [{ id: ruleId, action: { type: 'redirect' }, condition: { resourceTypes: ['main_frame'] } }] },
        network: [{ kind: 'redirect', phase: 'cold', response: { url: sourceUrl.split('#')[0], status } },
          { kind: 'cache', phase: 'warm', url: sourceUrl.split('#')[0] }] };
    })) };
}
test('warm-cache oracle accepts the full model and rejects missing cache proof, execution, counter and millisecond regressions', () => {
  requireWarmRedirectCache(model());
  const mutations = [e => e.cases[0].warm.hits.redirect++, e => e.cases[0].blocked.hits.landing++,
    e => e.cases[0].network.pop(),
    e => e.cases[0].warm.document.token = 'different', e => e.cases[0].warm.document.timeOrigin = 1,
    e => e.cases[0].warm.document.pageshowPersisted = true,
    e => e.cases[0].network[0].response.fromServiceWorker = true,
    e => e.cases[0].blocked.executed.push('protected'), e => e.cases[0].blocked.statistics.totalBlocked++,
    e => e.cases[0].warm.statistics.totalRedirects++, e => e.cases[0].blocked.installed = [],
    e => e.cases[0].blocked.usage.usageRemaindersMs['1089:general']++,
    e => e.storageEvents[0].value.dailyRuleUsage.newValue.usageRemaindersMs['1089:list-1']--];
  for (const mutate of mutations) { const evidence = model(); mutate(evidence); assert.throws(() => requireWarmRedirectCache(evidence)); }
});

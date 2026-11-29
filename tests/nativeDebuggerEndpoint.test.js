import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createNativeDebuggerObserver, ownedBrowserDebuggerUrl, waitForNativeDebugger } from '../e2e/native-debugger-endpoint.mjs';

const browserId = '00000000-0000-4000-8000-000000000001';
const debuggerUrl = endpoint => `${endpoint.replace('http:', 'ws:')}/devtools/browser/${browserId}`;
const announce = (observer, url) => observer.push(`\nDevTools listening on ${url}\n`);

// These exercise the owned-process protocol boundary, not native-browser acceptance.
async function discoveryServer(t, handle) {
  const requests = [];
  const server = createServer((request, response) => {
    requests.push({ method: request.method, url: request.url });
    handle(request, response);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    const closed = once(server, 'close');
    server.close(); server.closeAllConnections(); await closed;
  });
  return { endpoint: `http://127.0.0.1:${server.address().port}`, requests };
}

function launchWait(endpoint, options = {}) {
  const startedAt = Date.now(), timeout = 1000;
  const observer = createNativeDebuggerObserver({ endpoint, deadline: startedAt + timeout });
  return { endpoint, startedAt, timeout, observer, discovery: { attempts: 0, last: null }, ...options };
}

test('native debugger signal survives stderr chunks and accepts only its owned browser endpoint', async () => {
  const endpoint = 'http://127.0.0.1:49198';
  const observer = createNativeDebuggerObserver({ endpoint, deadline: 15000, now: () => 10 });
  observer.push('unrelated startup output\nDevTools listen');
  assert.equal(observer.current, null);
  observer.push(`ing on ${debuggerUrl(endpoint)}\r`);
  assert.equal(observer.current, null);
  observer.push('\nmore output\n');
  assert.deepEqual(await observer.ready, { url: debuggerUrl(endpoint), at: 10, method: 'stderr' });
  announce(observer, `ws://127.0.0.1:49198/devtools/browser/ffffffff-ffff-4fff-8fff-ffffffffffff`);
  assert.equal(observer.current.url, debuggerUrl(endpoint), 'later output cannot replace the launch endpoint');
});

test('native debugger discovery rejects foreign ports, hosts, credentials and non-browser targets', () => {
  const endpoint = 'http://127.0.0.1:49198', own = debuggerUrl(endpoint);
  const foreign = [
    own.replace(':49198/', ':49199/'), own.replace('127.0.0.1', 'localhost'),
    own.replace('127.0.0.1', '192.0.2.1'), own.replace('ws:', 'wss:'),
    own.replace('ws://', 'ws://user:password@'), own.replace('/browser/', '/page/'),
    `${own}?other=1`, `${own}#other`, own.replace(browserId, 'not-a-browser-id')
  ];
  const observer = createNativeDebuggerObserver({ endpoint, deadline: 100, now: () => 10 });
  for (const value of foreign) {
    assert.equal(ownedBrowserDebuggerUrl(value, endpoint), null, value);
    announce(observer, value);
  }
  assert.equal(observer.current, null);
  assert.equal(observer.rejected.length, foreign.length);
  assert.ok(observer.rejected.every(value => value.reason === 'not-owned-browser-endpoint'));
  assert.equal(ownedBrowserDebuggerUrl(own, endpoint), own);
});

test('native debugger signal cannot extend the original deadline', async () => {
  const endpoint = 'http://127.0.0.1:49198';
  const observer = createNativeDebuggerObserver({ endpoint, deadline: 15000, now: () => 15000 });
  announce(observer, debuggerUrl(endpoint));
  assert.equal(observer.current, null);
  assert.deepEqual(observer.rejected, [{ at: 15000, reason: 'after-deadline' }]);
  const discovery = { attempts: 0, last: null };
  await assert.rejects(waitForNativeDebugger({ endpoint, startedAt: 0, observer, discovery, now: () => 15000 }),
    /Native Chromium CDP startup timed out/);
  assert.equal(discovery.attempts, 0, 'no new HTTP budget starts after the launch deadline');
});

test('owned stderr endpoint cancels stalled HTTP discovery without replaying the launch', async t => {
  let requested;
  const requestSeen = new Promise(resolve => { requested = resolve; });
  const api = await discoveryServer(t, () => { requested(); }); // Keep /json/version pending.
  const config = launchWait(api.endpoint), waiting = waitForNativeDebugger(config);
  await requestSeen;
  announce(config.observer, debuggerUrl(api.endpoint));
  const ready = await waiting;
  assert.equal(ready.url, debuggerUrl(api.endpoint));
  assert.equal(ready.method, 'stderr');
  assert.equal(config.discovery.attempts, 1);
  assert.deepEqual(api.requests, [{ method: 'GET', url: '/json/version' }]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(config.discovery.last, null, 'cancelling the losing HTTP request must not overwrite evidence');
});

test('HTTP discovery still works when native stderr has no endpoint', async t => {
  let endpoint;
  const api = await discoveryServer(t, (_request, response) => {
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify({ webSocketDebuggerUrl: debuggerUrl(endpoint) }));
  });
  endpoint = api.endpoint;
  const config = launchWait(endpoint), ready = await waitForNativeDebugger(config);
  assert.equal(ready.method, 'http');
  assert.equal(ready.url, debuggerUrl(endpoint));
  assert.deepEqual(config.discovery.last, { status: 200, hasDebuggerUrl: true, ownedDebuggerUrl: true });
  assert.deepEqual(api.requests, [{ method: 'GET', url: '/json/version' }]);
});

test('foreign HTTP endpoints and HTTP errors cannot satisfy native launch readiness', async t => {
  for (const status of [200, 500]) {
    let endpoint;
    const api = await discoveryServer(t, (_request, response) => {
      response.statusCode = status;
      response.end(JSON.stringify({ webSocketDebuggerUrl: status === 200
        ? 'ws://127.0.0.1:1/devtools/browser/' + browserId : debuggerUrl(endpoint) }));
    });
    endpoint = api.endpoint;
    const config = launchWait(endpoint), startedAt = config.startedAt;
    let now = startedAt;
    await assert.rejects(waitForNativeDebugger({ ...config, now: () => now,
      sleep: async () => { now = startedAt + config.timeout; } }), /Native Chromium CDP startup timed out/);
    assert.equal(config.discovery.attempts, 1);
    assert.equal(config.discovery.last.status, status);
    assert.equal(config.observer.current, null);
  }
});

test('stalled HTTP discovery is aborted within the remaining launch budget', { timeout: 5000 }, async t => {
  let requested, expire;
  const requestSeen = new Promise(resolve => { requested = resolve; });
  const api = await discoveryServer(t, () => { requested(); });
  const config = launchWait(api.endpoint, { timeout: 100 });
  let now = config.startedAt;
  const realTimeout = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (callback, ms, ...args) => {
    if (!expire) {
      assert.equal(ms, 100, 'the HTTP request gets only the remaining launch budget');
      expire = () => { now = config.startedAt + 100; callback(); };
      return realTimeout(expire, 4000);
    }
    return realTimeout(callback, ms, ...args);
  });
  const waiting = assert.rejects(waitForNativeDebugger({ ...config, now: () => now }), /Native Chromium CDP startup timed out/);
  await requestSeen; expire(); await waiting;
  assert.equal(config.discovery.attempts, 1);
  assert.match(config.discovery.last.error, /TimeoutError/);
  assert.deepEqual(api.requests, [{ method: 'GET', url: '/json/version' }]);
});

test('an advertised endpoint cannot hide a spawn error or an already exited native process', async () => {
  const config = launchWait('http://127.0.0.1:49198');
  announce(config.observer, debuggerUrl(config.endpoint));
  const failure = Object.assign(new Error('controlled spawn failure'), { code: 'ENOENT' });
  await assert.rejects(waitForNativeDebugger({ ...config, getFailure: () => failure }), error => error === failure);
  await assert.rejects(waitForNativeDebugger({ ...config, getExit: () => ({ exitCode: 1, signalCode: null }),
    getStderr: () => 'controlled native exit' }), /Native Chromium exited before CDP: controlled native exit/);
  assert.equal(config.discovery.attempts, 0);
});

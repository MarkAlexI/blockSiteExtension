import test from 'node:test';
import assert from 'node:assert/strict';
import { createContext, runInContext } from 'node:vm';
import { BroadcastChannel } from 'node:worker_threads';
import { createPendingPageProbe, finishPendingScenario } from '../e2e/navigation-pending-support.mjs';

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject }; };
async function until(read, accepts) {
  const end = Date.now() + 2000; let value;
  do { value = await read(); if (accepts(value)) return value; await pause(5); } while (Date.now() < end);
  assert.fail(`Relay did not deliver: ${JSON.stringify(value)}`);
}

// API model with real Node BroadcastChannels and separate globals. Native
// extension/browser acceptance is recorded separately by scenario113–115.
async function fixture(holdFinalRead = false) {
  const response = deferred(), events = new Map(), messages = [];
  const tab = { id: 7, url: 'chrome-extension://owned/redirect.html', status: 'complete' };
  const old = createContext({ BroadcastChannel, location: { href: tab.url }, performance: { timeOrigin: 123.5 },
    window: { addEventListener: (name, callback) => events.set(name, callback) },
    chrome: { tabs: { getCurrent: async () => structuredClone(tab) },
      runtime: { sendMessage: message => { messages.push(structuredClone(message)); return response.promise; } } } });
  const inert = createContext({ BroadcastChannel });
  let navigating = false, pageCalls = 0;
  const evaluate = context => async (fn, input) => {
    context.input = input;
    return structuredClone(await runInContext(`(${fn.toString()})(input)`, context));
  };
  const observer = { evaluate: evaluate(inert) };
  const page = { async evaluate(...args) {
    assert.equal(navigating, false, 'never evaluate the old page while its navigation is pending');
    pageCalls++; return evaluate(old)(...args);
  } };
  const probe = await createPendingPageProbe(observer, page,
    { namespace: 'chrome', message: { type: 'record_redirect', documentToken: 'actual-document-token' }, holdFinalRead });
  await until(probe.read, p => p?.originalHref === tab.url);
  return { probe, response, tab, messages, pageCalls: () => pageCalls,
    startFinalRead() { assert.equal(navigating, false); return runInContext('chrome.tabs.getCurrent()', old); },
    navigate() { navigating = true; tab.status = 'loading'; tab.pendingUrl = 'https://newer.example/#fragment'; events.get('beforeunload')(); },
    async close() {
      await probe.close();
      // Only this Node-model teardown reaches into its VM; no browser page
      // evaluation is needed by the live probe's reads/releases/close.
      runInContext('__bdPendingPage.closed = true; __bdPendingPage.release?.(); __bdPendingPage.channel.close()', old);
    } };
}

test('pending page observations arrive through the inert relay without evaluating a navigating page', async () => {
  const f = await fixture();
  try {
    f.navigate();
    const p = await until(f.probe.read, p => p.beforeUnload === 1);
    assert.equal(p.href, p.originalHref); assert.equal(p.timeOrigin, 123.5); assert.equal(p.pagehide, 0);
    f.response.resolve({ success: false, obsolete: true });
    const settled = await until(f.probe.read, p => p.reply?.obsolete === true);
    assert.equal(settled.entered, false); assert.equal(f.pageCalls(), 1);
    assert.equal(f.messages.length, 1, 'relay does not add runtime messages');
  } finally { await f.close(); }
});

test('relay releases the existing final read and retains its real tab result during navigation', async () => {
  const f = await fixture(true);
  try {
    f.response.resolve({ success: true, to: 'https://chosen.example/#target' });
    const pendingRead = f.startFinalRead();
    await until(f.probe.read, p => p.entered && p.reply?.success === true);
    f.navigate();
    await until(f.probe.read, p => p.reply?.success === true && p.beforeUnload === 1);
    await f.probe.release();
    const tab = await pendingRead;
    const settled = await until(f.probe.read, p => p.returned);
    assert.equal(tab.pendingUrl, 'https://newer.example/#fragment');
    assert.deepEqual(settled.reads, [tab]);
    assert.equal(f.pageCalls(), 1);
  } finally { await f.close(); }
});

test('native channel rejection is relayed without a worker readiness request', async () => {
  const f = await fixture();
  try {
    f.navigate(); f.response.reject(new Error('Native response channel closed'));
    const p = await until(f.probe.read, p => Boolean(p.error));
    assert.equal(p.error, 'Error: Native response channel closed'); assert.equal(p.reply, undefined);
    assert.equal(f.pageCalls(), 1); assert.equal(f.messages.length, 1);
  } finally { await f.close(); }
});

test('each pending page relay is isolated from other documents', async () => {
  const first = await fixture(), second = await fixture();
  try {
    first.navigate(); first.response.resolve({ success: false, obsolete: true });
    await until(first.probe.read, p => p.reply?.obsolete === true);
    const untouched = await second.probe.read();
    assert.equal(untouched.beforeUnload, 0); assert.equal(untouched.reply, undefined);
  } finally { await first.close(); await second.close(); }
});

test('pending cleanup preserves the primary failure and attaches evidence after teardown errors', async () => {
  const failure = new Error('primary scenario failure'), evidence = {}, calls = [];
  await assert.rejects(finishPendingScenario({ failure, evidence, steps: [
    ['CDP', async () => { calls.push('CDP'); throw new Error('target closed'); }],
    ['HTTP', async () => { calls.push('HTTP'); }]
  ], attach: async value => { calls.push('attach'); assert.equal(value.failure.message, failure.message);
    assert.equal(value.cleanupErrors[0].label, 'CDP'); } }), error => error === failure);
  assert.deepEqual(calls, ['CDP', 'HTTP', 'attach']);
});

test('a cleanup-only error still fails after the pending evidence has been attached', async () => {
  let attached = false;
  await assert.rejects(finishPendingScenario({ evidence: {}, steps: [['CDP', async () => { throw new Error('detach'); }]],
    attach: async () => { attached = true; } }), AggregateError);
  assert.equal(attached, true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createContext, runInContext } from 'node:vm';
import { navigationRestartBackend } from '../e2e/native-navigation-restart.mjs';

// API model, not native restart evidence. Separate JS globals reproduce a new
// worker lifetime while Chromium reuses its DevTools target identity.
function fixture({ closeSuccess = true, lingeringPolls = 0 } = {}) {
  const workerUrl = 'chrome-extension://owned/background.js';
  const target = { targetId: 'reused-target', type: 'service_worker', url: workerUrl };
  const calls = [], evaluations = [];
  let running = true, stopping = false, realmNumber = 0, worker;
  const wake = () => {
    running = true; stopping = false;
    const realm = createContext({ crypto: { randomUUID: () => `realm-${++realmNumber}` },
      performance: { timeOrigin: 1000 + realmNumber } });
    worker = { url: () => workerUrl, async evaluate(fn) {
      assert.equal(running, true, 'never inspect a stopped worker');
      evaluations.push(worker);
      return runInContext(`(${fn.toString()})()`, realm);
    } };
    return worker;
  };
  wake();
  const command = { async send(method, params) {
    calls.push({ method, params });
    if (method === 'Target.getTargets') {
      if (stopping && lingeringPolls-- <= 0) running = false;
      return { targetInfos: [
        { targetId: 'other-extension', type: 'service_worker', url: 'chrome-extension://other/background.js' },
        { targetId: 'observer', type: 'page', url: workerUrl },
        ...(running ? [target] : [])
      ] };
    }
    assert.equal(method, 'Target.closeTarget');
    assert.deepEqual(params, { targetId: target.targetId });
    if (closeSuccess) stopping = true;
    return { success: closeSuccess };
  }, async detach() { calls.push({ method: 'detach' }); } };
  const observer = {}, option = { async close() { calls.push({ method: 'close-options' }); } };
  const e = { id: 'owned', manifest: { background: { service_worker: 'background.js' } },
    profile: '/same-profile', options: [option], nativeBrowser: { async newBrowserCDPSession() { return command; } },
    nativeOwner: { async diagnostics() { return { pid: 101 }; } },
    context: { pages: () => [observer, option], serviceWorkers: () => running ? [worker] : [] } };
  return { e, observer, calls, evaluations, wake, command };
}

test('restart backend detects a new JS realm when the native target ID is reused', async () => {
  const f = fixture(), backend = await navigationRestartBackend(f.e, f.observer);
  assert.deepEqual(f.e.options, []);
  const before = await backend.read({ inspectRealm: true });
  assert.equal(before.targetId, 'reused-target');
  assert.equal(typeof before.contextId, 'string');
  assert.notEqual(before.contextId, before.targetId);
  assert.ok(Number.isFinite(before.timeOrigin));
  assert.equal((await backend.read({ inspectRealm: true })).contextId, before.contextId, 'warm realm stays identifiable');
  const inspected = f.evaluations.length;
  const stopped = await backend.stop();
  assert.equal(stopped.state, 'stopped');
  assert.equal(stopped.contextId, null);
  assert.equal(stopped.targetId, null);
  assert.equal((await backend.read()).state, 'stopped');
  assert.equal((await backend.read({ inspectRealm: true })).contextId, null);
  assert.equal(f.evaluations.length, inspected, 'termination and stopped reads never evaluate the worker');
  const replacement = f.wake();
  const after = await backend.read({ inspectRealm: true });
  assert.equal(after.targetId, before.targetId);
  assert.notEqual(after.contextId, before.contextId, 'identity belongs to the JS global, not the target');
  assert.equal(after.processId, before.processId);
  assert.equal(after.profile, before.profile);
  await backend.finish(); assert.equal(f.e.worker, replacement);
  await backend.close(); assert.equal(f.calls.at(-1).method, 'detach');
});

test('restart backend keeps native observations and stop polling free of worker evaluation', async () => {
  const f = fixture({ lingeringPolls: 2 }), backend = await navigationRestartBackend(f.e, f.observer);
  assert.equal((await backend.read()).state, 'running');
  assert.equal(f.evaluations.length, 0, 'a spontaneous wake is observed without inspection');
  await backend.read({ inspectRealm: true });
  const inspected = f.evaluations.length;
  await backend.stop();
  assert.equal(f.evaluations.length, inspected, 'even a lingering running target is not inspected during stop');
  assert.equal(f.calls.filter(call => call.method === 'Target.closeTarget').length, 1);
});

test('restart backend rejects multiple matching native workers', async () => {
  const f = fixture();
  f.command.send = async () => ({ targetInfos: Array.from({ length: 2 }, (_, index) => ({
    targetId: String(index), type: 'service_worker', url: 'chrome-extension://owned/background.js'
  })) });
  const backend = await navigationRestartBackend(f.e, f.observer);
  await assert.rejects(backend.read(), /one native extension worker/);
  assert.equal(f.evaluations.length, 0);
});

test('restart backend rejects failed native termination without inspecting the worker', async () => {
  const f = fixture({ closeSuccess: false }), backend = await navigationRestartBackend(f.e, f.observer);
  await assert.rejects(backend.stop());
  assert.equal(f.evaluations.length, 0);
});

test('restart backend refuses to substitute a target ID for an unavailable realm', async () => {
  const f = fixture(); f.e.context.serviceWorkers = () => [];
  const backend = await navigationRestartBackend(f.e, f.observer);
  assert.equal((await backend.read()).state, 'running');
  await assert.rejects(backend.read({ inspectRealm: true }), /running native extension worker/);
});

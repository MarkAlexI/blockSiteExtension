import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { requireWorkerCatalogBeforeCleanup } from '../e2e/native-worker-catalog.mjs';

const id = 'a'.repeat(32), endpoint = 'http://127.0.0.1:12345';
const origin = `chrome-extension://${id}`;
const browserWebSocketDebuggerUrl = 'ws://127.0.0.1:12345/devtools/browser/owned-browser';
const messages = { header: 'Site Blocker', deletebtn: 'Delete', blockingmode_header: 'Blocking',
  daily_limit_usage: '7 / 10 min', '@@extension_id': id, '@@ui_locale': 'en', '@@bidi_dir': 'ltr' };

function fixture({ catalog = messages, mode = 'reply', loadedBeforeAttach = false, isolatedContext = false, foreignSession = false } = {}) {
  const events = [], commands = [], calls = [], attachments = [];
  let moduleLoaded = loadedBeforeAttach;
  const globals = { location: { href: `${origin}/scripts/service_worker.js` }, chrome: {
    runtime: { id, getManifest: () => ({ default_locale: 'en' }) },
    i18n: { getUILanguage: () => 'en-US', getMessage(key) { calls.push(key); return catalog[key] ?? ''; } }
  } };
  class Socket extends EventTarget {
    constructor(url) {
      super(); this.closed = false; events.push(['connect', url]);
      queueMicrotask(() => {
        if (mode === 'open-hang') return;
        this.dispatchEvent(new Event('open'));
      });
    }
    packet(packet, root = false) { this.dispatchEvent(new MessageEvent('message', {
      data: JSON.stringify({ ...(!root ? { sessionId: 'owned-session' } : {}), ...packet }) })); }
    send(text) {
      const command = JSON.parse(text); commands.push(command);
      if (command.method === 'Target.attachToTarget') {
        assert.deepEqual(command, { id: 0, method: 'Target.attachToTarget', params: { targetId: 'worker', flatten: true } });
        queueMicrotask(() => {
          if (mode === 'attach-hang') return;
          if (mode === 'attach-error') { this.packet({ id: 0, error: { message: 'Cannot attach' } }, true); return; }
          if (loadedBeforeAttach) this.packet({ method: 'Inspector.workerScriptLoaded' });
          this.packet({ id: 0, result: { sessionId: 'owned-session' } }, true);
        }); return;
      }
      assert.equal(command.sessionId, 'owned-session');
      if (command.method === 'Runtime.enable') {
        queueMicrotask(() => {
          if (mode === 'protocol-error') { this.packet({ id: command.id, error: { message: 'Runtime unavailable' } }); return; }
          if (isolatedContext) this.packet({ method: 'Runtime.executionContextCreated',
            params: { context: { id: 99, auxData: { isDefault: false } } } });
          if (foreignSession) this.packet({ sessionId: 'unrelated-session', method: 'Runtime.executionContextCreated',
            params: { context: { id: 99, auxData: { isDefault: true } } } });
          this.packet({ method: 'Runtime.executionContextCreated', params: { context: {
            id: 23, uniqueId: 'owned-context', origin, auxData: { isDefault: true } } } });
          this.packet({ id: command.id, result: {} });
        });
        return;
      }
      if (command.method === 'Runtime.runIfWaitingForDebugger') {
        queueMicrotask(() => {
          this.packet({ id: command.id, result: {} });
          if (mode === 'context-destroyed') {
            this.packet({ method: 'Runtime.executionContextDestroyed', params: { executionContextId: 23 } }); return;
          }
          if (mode === 'detached') { this.packet({ method: 'Target.detachedFromTarget', params: { sessionId: 'owned-session' } }, true); return; }
          if (mode === 'hang') return;
          moduleLoaded = true;
          this.packet({ method: 'Inspector.workerScriptLoaded' });
        });
        return;
      }
      assert.equal(command.method, 'Runtime.evaluate');
      if (mode === 'evaluation-hang') return;
      if (mode === 'close') { this.close(); return; }
      if (mode === 'error') { this.dispatchEvent(new Event('error')); return; }
      let result;
      try {
        // This is the observed restart interleaving: a V8 context exists before
        // the worker module installs its native runtime bindings. An untargeted
        // evaluation can also run outside the extension's default context.
        const scope = moduleLoaded && command.params.contextId === 23 ? globals : { chrome: {} };
        if (mode === 'exception') throw new Error('binding unavailable');
        result = { result: { value: runInNewContext(command.params.expression, scope) } };
      } catch (error) { result = { exceptionDetails: { text: String(error) } }; }
      const packet = { id: command.id, result, sessionId: mode === 'wrong-session' ? 'unrelated-session' : 'owned-session' };
      queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', {
        data: mode === 'invalid-json' ? '{' : JSON.stringify(packet)
      })));
    }
    close() {
      if (this.closed) return; this.closed = true;
      queueMicrotask(() => { events.push(['disconnected']); this.dispatchEvent(new Event('close')); });
    }
  }
  const readiness = { waitForInstall: true, installReady: { id: 'options' },
    timeout: ['hang', 'evaluation-hang', 'open-hang', 'attach-hang', 'wrong-session'].includes(mode) ? 20 : 1000,
    targets: [{ id: 'options', type: 'page', url: `${origin}/options/options.html` },
      { id: 'worker', type: 'service_worker', url: `${origin}/scripts/service_worker.js`,
        webSocketDebuggerUrl: 'ws://127.0.0.1:12345/devtools/page/worker' }] };
  const testInfo = { async attach(label, attachment) {
    assert.equal(events.at(-1)[0], 'disconnected', 'the worker transport is gone before the gate finishes');
    attachments.push({ label, snapshot: JSON.parse(attachment.body) });
  } };
  return { readiness, Socket, testInfo, events, commands, calls, attachments };
}
const observe = f => requireWorkerCatalogBeforeCleanup(endpoint, f.readiness,
  { Socket: f.Socket, testInfo: f.testInfo, browserWebSocketDebuggerUrl });

test('native catalog waits for module evaluation and targets its real context before cleanup', async () => {
  const f = fixture();
  const snapshot = await observe(f);
  assert.equal(snapshot.predefinedMessages['@@extension_id'], id);
  assert.equal(snapshot.messages.daily_limit_usage, '7 / 10 min');
  assert.deepEqual(f.commands.map(command => command.method),
    ['Target.attachToTarget', 'Runtime.enable', 'Runtime.runIfWaitingForDebugger', 'Runtime.evaluate']);
  assert.deepEqual(f.events[0], ['connect', browserWebSocketDebuggerUrl]);
  assert.equal(f.commands.at(-1).params.contextId, 23);
  assert.deepEqual(f.calls, Object.keys(messages));
  assert.equal(f.attachments[0].label, 'native-worker-i18n-before-cleanup');
  assert.equal(f.events.at(-1)[0], 'disconnected');
});

test('an existing-profile restart without an install view performs no worker API call', async () => {
  const f = fixture(); f.readiness.installReady = null; f.readiness.waitForInstall = false;
  assert.equal(await observe(f), null);
  assert.deepEqual(f.events, []);
});

test('worker readiness does not depend on a restored or newly created Options title', async () => {
  const f = fixture(); f.readiness.installReady = null; f.readiness.targets.shift();
  assert.equal((await observe(f)).id, id);
  assert.deepEqual(f.calls, Object.keys(messages));
});

test('a script-loaded event replayed before the runtime context is also accepted', async () => {
  const f = fixture({ loadedBeforeAttach: true });
  assert.equal((await observe(f)).id, id);
  assert.equal(f.commands.filter(command => command.method === 'Runtime.evaluate').length, 1);
});

test('unrelated isolated contexts cannot receive the native extension catalog evaluation', async () => {
  const f = fixture({ isolatedContext: true });
  assert.equal((await observe(f)).id, id);
  assert.equal(f.commands.at(-1).params.contextId, 23);
});

test('events from another flattened session never select its default context', async () => {
  const f = fixture({ foreignSession: true });
  assert.equal((await observe(f)).id, id);
  assert.equal(f.commands.at(-1).params.contextId, 23);
});

test('an empty native bundle fails before cleanup with its unmodified diagnostic snapshot', async () => {
  const f = fixture({ catalog: {} });
  await assert.rejects(observe(f), /Native i18n binding failed/);
  assert.equal(f.attachments.length, 1);
  assert.ok(Object.values(f.attachments[0].snapshot.messages).every(value => value === ''));
  assert.ok(Object.values(f.attachments[0].snapshot.predefinedMessages).every(value => value === ''));
});

for (const count of [0, 2]) {
  test(`missing or duplicate workers cannot pass native catalog readiness (${count})`, async () => {
    const f = fixture(), worker = f.readiness.targets[1];
    f.readiness.targets = [f.readiness.targets[0], ...Array(count).fill(worker)];
    await assert.rejects(observe(f), /one already exposed extension worker/);
    assert.deepEqual(f.events, []);
  });
}

for (const url of ['ws://127.0.0.1:9999/devtools/page/worker',
  'ws://127.0.0.1:12345/devtools/browser/worker']) {
  test('native catalog inspection refuses an unowned CDP target ' + url, async () => {
    const f = fixture(); f.readiness.targets[1].webSocketDebuggerUrl = url;
    await assert.rejects(observe(f));
    assert.deepEqual(f.events, []);
  });
}

for (const url of ['ws://127.0.0.1:9999/devtools/browser/owned-browser', 'ws://127.0.0.1:12345/devtools/page/worker']) {
  test('native catalog refuses an unowned or non-browser root endpoint ' + url, async () => {
    const f = fixture();
    await assert.rejects(requireWorkerCatalogBeforeCleanup(endpoint, f.readiness,
      { Socket: f.Socket, testInfo: f.testInfo, browserWebSocketDebuggerUrl: url }));
    assert.deepEqual(f.events, []);
  });
}

for (const mode of ['exception', 'invalid-json', 'close', 'error', 'protocol-error', 'context-destroyed', 'hang', 'evaluation-hang',
  'open-hang', 'attach-hang', 'attach-error', 'detached', 'wrong-session']) {
  test('native catalog observation preserves transport failure without retry: ' + mode, async () => {
    const f = fixture({ mode });
    await assert.rejects(observe(f), error => {
      assert.equal(error.nativeReadiness.phase, 'worker-catalog');
      assert.equal(error.nativeReadiness.targetId, 'worker');
      if (mode === 'hang') {
        assert.equal(error.nativeReadiness.scriptLoaded, false);
        assert.equal(error.nativeReadiness.evaluating, false);
      }
      return true;
    });
    const shouldEvaluate = !['protocol-error', 'context-destroyed', 'hang', 'open-hang', 'attach-hang', 'attach-error', 'detached'].includes(mode);
    assert.equal(f.commands.filter(command => command.method === 'Runtime.evaluate').length, shouldEvaluate ? 1 : 0);
    if (!shouldEvaluate) assert.deepEqual(f.calls, []);
    assert.equal(f.attachments.length, 0);
    assert.equal(f.events.at(-1)[0], 'disconnected');
  });
}

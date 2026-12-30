import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { requireWorkerCatalogBeforeCleanup } from '../e2e/native-worker-catalog.mjs';

const id = 'a'.repeat(32), endpoint = 'http://127.0.0.1:12345';
const origin = `chrome-extension://${id}`;
const browserWebSocketDebuggerUrl = 'ws://127.0.0.1:12345/devtools/browser/owned-browser';
const workerWebSocketDebuggerUrl = 'ws://127.0.0.1:12345/devtools/page/worker';
const messages = { header: 'Site Blocker', deletebtn: 'Delete', blockingmode_header: 'Blocking',
  daily_limit_usage: '7 / 10 min', '@@extension_id': id, '@@ui_locale': 'en', '@@bidi_dir': 'ltr' };

function fixture({ catalog = messages, mode = 'reply', modes, timeout, latePacketsOnClose = false,
  loadedBeforeAttach = false, isolatedContext = false, foreignSession = false, probes = 'reply', synchronousClose = false } = {}) {
  const events = [], commands = [], calls = [], attachments = [];
  let moduleLoaded = loadedBeforeAttach, connections = 0;
  const globals = { location: { href: `${origin}/scripts/service_worker.js` }, chrome: {
    runtime: { id, getManifest: () => ({ default_locale: 'en' }) },
    i18n: { getUILanguage: () => 'en-US', getMessage(key) { calls.push(key); return catalog[key] ?? ''; } }
  } };
  class Socket extends EventTarget {
    constructor(url) {
      super(); this.closed = false; this.mode = modes?.[connections] ?? mode;
      this.direct = url === workerWebSocketDebuggerUrl;
      const session = connections++ ? `owned-session-${connections}` : 'owned-session';
      this.sessionId = this.direct ? undefined : session;
      events.push(['connect', url]);
      queueMicrotask(() => {
        if (this.mode === 'open-hang') return;
        this.dispatchEvent(new Event('open'));
      });
    }
    packet(packet, root = false) { this.dispatchEvent(new MessageEvent('message', {
      data: JSON.stringify({ ...(!root ? { sessionId: this.sessionId } : {}), ...packet }) })); }
    send(text) {
      const mode = this.mode, command = JSON.parse(text); commands.push(command);
      if (['Browser.getVersion', 'Schema.getDomains', 'Target.getTargetInfo'].includes(command.method)) {
        const worker = command.method === 'Schema.getDomains';
        if (this.direct) assert.equal(worker, true, 'no browser root probes on a direct target');
        assert.equal(command.sessionId, worker ? this.sessionId : undefined);
        assert.deepEqual(command.params, command.method === 'Target.getTargetInfo' ? { targetId: 'worker' } : {});
        if (probes === 'silent' || (probes === 'root-only' && worker) || (probes === 'session-only' && !worker)) return;
        const result = probes === 'malformed' ? {} : command.method === 'Browser.getVersion' ?
          { product: 'Chrome/151.0.0.0', revision: '@pinned', protocolVersion: '1.3', userAgent: 'omit' } :
          worker ? { domains: [{ name: 'Runtime', version: '1.3' }], extra: 'omit' } :
          { targetInfo: { targetId: 'worker', type: 'service_worker', url: `${origin}/scripts/service_worker.js`,
            attached: true, title: 'omit', browserContextId: 'omit' } };
        const packet = { id: command.id, ...(probes === 'errors' ? { error: { message: 'probe unsupported' } } : { result }) };
        if (probes === 'wrong-session') packet.sessionId = 'unrelated-session';
        queueMicrotask(() => this.packet(packet, !worker));
        return;
      }
      if (command.method === 'Target.attachToTarget') {
        assert.equal(this.direct, false, 'a direct worker connection needs no flattened attachment');
        assert.deepEqual(command, { id: 0, method: 'Target.attachToTarget', params: { targetId: 'worker', flatten: true } });
        queueMicrotask(() => {
          if (mode === 'attach-hang') return;
          if (mode === 'attach-error') { this.packet({ id: 0, error: { message: 'Cannot attach' } }, true); return; }
          this.packet({ method: 'Target.attachedToTarget', params: { sessionId: this.sessionId,
            targetInfo: { targetId: 'worker', type: 'service_worker', url: `${origin}/scripts/service_worker.js` },
            waitingForDebugger: false } }, true);
          if (loadedBeforeAttach) this.packet({ method: 'Inspector.workerScriptLoaded' });
          this.packet({ id: 0, result: { sessionId: this.sessionId } }, true);
        }); return;
      }
      assert.equal(command.sessionId, this.sessionId);
      if (mode.startsWith('bootstrap-')) return;
      if (command.method === 'Runtime.enable') {
        queueMicrotask(() => {
          if (mode === 'unsolicited-evaluation') {
            this.packet({ id: 3, result: { result: { value: {} } } }); return;
          }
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
          if (mode === 'detached') {
            this.packet(this.direct ? { method: 'Inspector.detached' } :
              { method: 'Target.detachedFromTarget', params: { sessionId: 'owned-session' } }, true); return;
          }
          if (mode === 'hang') return;
          if (mode === 'delayed-module') {
            setTimeout(() => { moduleLoaded = true; this.packet({ method: 'Inspector.workerScriptLoaded' }); }, 50);
            return;
          }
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
      const packet = { id: command.id, result, sessionId: mode === 'wrong-session' ? 'unrelated-session' : this.sessionId };
      queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', {
        data: mode === 'invalid-json' ? '{' : JSON.stringify(packet)
      })));
    }
    close() {
      if (this.closed) return; this.closed = true;
      if (this.mode === 'bootstrap-close-hang') return;
      if (latePacketsOnClose) {
        this.packet({ method: 'Runtime.executionContextCreated', params: { context: { id: 23 } } });
        this.packet({ method: 'Inspector.workerScriptLoaded' });
        this.packet({ id: 1, result: {} }); this.packet({ id: 2, result: {} });
      }
      const closed = () => { events.push(['disconnected']); this.dispatchEvent(new Event('close')); };
      if (synchronousClose) closed(); else queueMicrotask(closed);
    }
  }
  const readiness = { waitForInstall: true, installReady: { id: 'options' },
    timeout: timeout ?? (['hang', 'evaluation-hang', 'open-hang', 'attach-hang', 'wrong-session'].includes(mode) ? 20 : 1000),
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

const flushMicrotasks = async () => { for (let index = 0; index < 30; index++) await Promise.resolve(); };

for (const mode of ['open-hang', 'evaluation-hang']) test(`synchronous close preserves the primary timeout (${mode})`, async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 });
  const f = fixture({ mode, timeout: 1000, synchronousClose: true });
  const rejected = assert.rejects(observe(f), error => {
    assert.equal(error.name, 'Error'); assert.match(error.message, /Native worker catalog prerequisite timed out/);
    assert.equal(error.nativeReadiness.closed, true); assert.equal(error.nativeReadiness.replied, false);
    assert.equal(error.nativeReadiness.attempts.length, 1);
    return true;
  });
  await flushMicrotasks(); t.mock.timers.tick(1000); await rejected;
  assert.deepEqual(f.attachments, [], 'no empty observation may pass into the native i18n gate');
  assert.equal(f.events.filter(event => event[0] === 'connect').length, 1);
});

test('a closed silent bootstrap followed by a connecting timeout retains both attempts and the original deadline', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 });
  const f = fixture({ modes: ['bootstrap-hang', 'open-hang'], probes: 'silent', timeout: 1000, synchronousClose: true });
  const rejected = assert.rejects(observe(f), error => {
    assert.match(error.message, /Native worker catalog prerequisite timed out/);
    const [first, second] = error.nativeReadiness.attempts;
    assert.equal(error.nativeReadiness.attempts.length, 2);
    assert.equal(first.opened, true); assert.equal(first.workerMessages, 0); assert.equal(first.receivedMessages, 2);
    assert.equal(first.closed, true); assert.match(first.error, /bootstrap channel stalled/);
    assert.equal(second.opened, false); assert.equal(second.closed, true); assert.equal(second.replied, false);
    assert.equal(second.elapsedMs, second.timeoutMs); assert.equal(second.timeoutMs, 666);
    return true;
  });
  await flushMicrotasks(); t.mock.timers.tick(334); await flushMicrotasks();
  assert.equal(f.events.filter(event => event[0] === 'connect').length, 2);
  t.mock.timers.tick(666); await rejected;
  assert.equal(f.commands.filter(command => command.method === 'Runtime.evaluate').length, 0);
  assert.deepEqual(f.calls, []); assert.deepEqual(f.attachments, []);
});

test('synchronous close after a real catalog reply still accepts only that reply', async () => {
  const f = fixture({ synchronousClose: true });
  assert.equal((await observe(f)).id, id);
  assert.equal(f.commands.filter(command => command.method === 'Runtime.evaluate').length, 1);
  assert.equal(f.attachments.length, 1);
  assert.equal(f.attachments[0].label, 'native-worker-i18n-before-cleanup');
});

test('native catalog waits for module evaluation and targets its real context before cleanup', async () => {
  const f = fixture();
  const snapshot = await observe(f);
  assert.equal(snapshot.predefinedMessages['@@extension_id'], id);
  assert.equal(snapshot.messages.daily_limit_usage, '7 / 10 min');
  assert.deepEqual(f.commands.filter(command => command.id < 4).map(command => command.method),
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
    assert.equal(f.events.filter(event => event[0] === 'connect').length, 1);
  });
}

test('the observed silent flattened session is closed before one direct connection to the same worker', async () => {
  const f = fixture({ modes: ['bootstrap-hang', 'reply'], timeout: 120 });
  assert.equal((await observe(f)).id, id);
  assert.deepEqual(f.events.map(event => event[0]), ['connect', 'disconnected', 'connect', 'disconnected']);
  assert.deepEqual(f.events.filter(event => event[0] === 'connect').map(event => event[1]),
    [browserWebSocketDebuggerUrl, workerWebSocketDebuggerUrl]);
  assert.equal(f.commands.filter(command => command.method === 'Target.attachToTarget').length, 1);
  assert.ok(f.commands.filter(command => command.method === 'Target.attachToTarget').every(command => command.params.targetId === 'worker'));
  const evaluations = f.commands.filter(command => command.method === 'Runtime.evaluate');
  assert.equal(evaluations.length, 1); assert.equal(Object.hasOwn(evaluations[0], 'sessionId'), false);
  assert.deepEqual(f.calls, Object.keys(messages));
  const [transport, catalog] = f.attachments;
  assert.equal(transport.label, 'native-worker-catalog-transport');
  assert.equal(transport.snapshot.budgetMs, 120);
  const [first, second] = transport.snapshot.attempts;
  assert.equal(first.transport, 'flattened-browser'); assert.equal(second.transport, 'direct-worker');
  assert.equal(second.probes.browserVersion.state, 'not_requested');
  assert.equal(second.probes.workerTarget.state, 'not_requested');
  assert.equal(second.probes.workerSchema.state, 'replied');
  assert.equal(first.receivedMessages, 5); assert.equal(first.workerMessages, 0);
  assert.equal(first.context, null); assert.equal(first.scriptLoaded, false); assert.equal(first.evaluating, false);
  assert.equal(first.closed, true); assert.equal(second.closed, true);
  assert.ok(second.timeoutMs < first.timeoutMs); assert.equal(second.replied, true);
  assert.equal(catalog.label, 'native-worker-i18n-before-cleanup');
});

test('a recovered channel still rejects an empty native catalog with its real snapshot', async () => {
  const f = fixture({ modes: ['bootstrap-hang', 'reply'], catalog: {}, timeout: 120 });
  await assert.rejects(observe(f), /Native i18n binding failed/);
  assert.equal(f.attachments.length, 2);
  assert.ok(Object.values(f.attachments.at(-1).snapshot.messages).every(message => message === ''));
  assert.equal(f.commands.filter(command => command.method === 'Runtime.evaluate').length, 1);
});

test('two silent channels fail within the same setup budget without a third attempt or evaluation', async () => {
  const f = fixture({ modes: ['bootstrap-hang', 'bootstrap-hang'], timeout: 120 });
  await assert.rejects(observe(f), error => {
    const attempts = error.nativeReadiness.attempts;
    assert.equal(attempts.length, 2); assert.equal(attempts[0].closed, true);
    assert.ok(attempts[1].timeoutMs < attempts[0].timeoutMs);
    assert.ok(attempts.every(attempt => attempt.workerMessages === 0 && !attempt.evaluating));
    return /timed out/.test(error.message);
  });
  assert.equal(f.events.filter(event => event[0] === 'connect').length, 2);
  assert.equal(f.commands.filter(command => command.method === 'Runtime.evaluate').length, 0);
  assert.deepEqual(f.calls, []);
});

test('a missing first close handshake cannot create overlapping worker observers', async () => {
  const f = fixture({ modes: ['bootstrap-close-hang', 'reply'], timeout: 120 });
  await assert.rejects(observe(f), error => {
    assert.equal(error.nativeReadiness.closed, false);
    assert.equal(error.nativeReadiness.attempts.length, 1); return true;
  });
  assert.equal(f.events.filter(event => event[0] === 'connect').length, 1);
  assert.deepEqual(f.calls, []);
});

test('late packets from the closing first channel cannot start or satisfy an evaluation', async () => {
  const f = fixture({ modes: ['bootstrap-hang', 'reply'], latePacketsOnClose: true, timeout: 120 });
  assert.equal((await observe(f)).id, id);
  const evaluations = f.commands.filter(command => command.method === 'Runtime.evaluate');
  assert.equal(evaluations.length, 1); assert.equal(Object.hasOwn(evaluations[0], 'sessionId'), false);
  assert.equal(f.attachments[0].snapshot.attempts[0].workerMessages, 0);
});

test('partial worker progress keeps the original deadline and is never discarded at the bootstrap cutoff', async () => {
  const f = fixture({ mode: 'delayed-module', timeout: 120 });
  assert.equal((await observe(f)).id, id);
  assert.equal(f.events.filter(event => event[0] === 'connect').length, 1);
  assert.equal(f.commands.filter(command => command.method === 'Runtime.evaluate').length, 1);
});

test('a script-loaded replay alone prevents a silent-channel reconnect', async () => {
  const f = fixture({ mode: 'bootstrap-hang', loadedBeforeAttach: true, timeout: 60 });
  await assert.rejects(observe(f), error => {
    assert.equal(error.nativeReadiness.scriptLoaded, true);
    assert.equal(error.nativeReadiness.attempts.length, 1); return true;
  });
  assert.equal(f.events.filter(event => event[0] === 'connect').length, 1);
});

for (const probes of ['reply', 'root-only', 'session-only', 'silent', 'errors', 'malformed', 'wrong-session']) {
  test(`read-only CDP probes diagnose a silent worker without satisfying readiness (${probes})`, async () => {
    const f = fixture({ modes: ['bootstrap-hang', 'bootstrap-hang'], probes, timeout: 120 });
    await assert.rejects(observe(f), error => {
      const attempts = error.nativeReadiness.attempts;
      assert.equal(attempts.length, 2);
      for (const attempt of attempts) {
        const expected = name => attempt.transport === 'direct-worker' && name !== 'workerSchema' ? 'not_requested' :
          probes === 'errors' ? 'error' : probes === 'malformed' ? 'malformed' :
          probes === 'silent' || probes === 'wrong-session' ||
          (probes === 'root-only' && name === 'workerSchema') ||
          (probes === 'session-only' && name !== 'workerSchema') ? 'pending' : 'replied';
        for (const name of ['browserVersion', 'workerSchema', 'workerTarget'])
          assert.equal(attempt.probes[name].state, expected(name), name);
        assert.equal(attempt.workerMessages, 0, 'browser-side probe replies are not renderer bootstrap progress');
        assert.equal(attempt.context, null); assert.equal(attempt.evaluating, false);
      }
      if (probes === 'reply') {
        const p = attempts[0].probes;
        assert.deepEqual(p.browserVersion.value,
          { product: 'Chrome/151.0.0.0', revision: '@pinned', protocolVersion: '1.3' });
        assert.deepEqual(p.workerSchema.value, [{ name: 'Runtime', version: '1.3' }]);
        assert.deepEqual(p.workerTarget.value, { targetId: 'worker', type: 'service_worker',
          url: `${origin}/scripts/service_worker.js`, attached: true });
      }
      return /timed out/.test(error.message);
    });
    assert.equal(f.events.filter(event => event[0] === 'connect').length, 2);
    assert.equal(f.commands.filter(command => command.method === 'Runtime.evaluate').length, 0);
    assert.deepEqual(f.calls, []);
    assert.ok(f.commands.every(command => ['Target.attachToTarget', 'Runtime.enable',
      'Runtime.runIfWaitingForDebugger', 'Browser.getVersion', 'Schema.getDomains', 'Target.getTargetInfo'].includes(command.method)));
  });
}

test('probe errors cannot replace or hide a real empty catalog failure', async () => {
  const f = fixture({ catalog: {}, probes: 'errors' });
  await assert.rejects(observe(f), /Native i18n binding failed/);
  assert.equal(f.events.filter(event => event[0] === 'connect').length, 1);
  assert.ok(Object.values(f.attachments[0].snapshot.messages).every(message => message === ''));
});

test('direct recovery rejects foreign-session contexts and requires its own worker context', async () => {
  const f = fixture({ modes: ['bootstrap-hang', 'reply'], foreignSession: true, timeout: 120 });
  assert.equal((await observe(f)).id, id);
  const evaluations = f.commands.filter(command => command.method === 'Runtime.evaluate');
  assert.equal(evaluations.length, 1);
  assert.equal(evaluations[0].params.contextId, 23);
  assert.equal(Object.hasOwn(evaluations[0], 'sessionId'), false);
});

for (const mode of ['protocol-error', 'context-destroyed', 'detached', 'hang', 'wrong-session', 'close', 'exception',
  'unsolicited-evaluation']) {
  test('direct worker recovery cannot bypass the native gate or retry again: ' + mode, async () => {
    const f = fixture({ modes: ['bootstrap-hang', mode], timeout: 120 });
    await assert.rejects(observe(f), error => {
      const attempts = error.nativeReadiness.attempts;
      assert.equal(attempts.length, 2);
      assert.equal(attempts[0].transport, 'flattened-browser');
      assert.equal(attempts[1].transport, 'direct-worker');
      assert.equal(attempts[0].closed, true);
      assert.equal(attempts[1].replied, false);
      assert.equal(attempts[1].sessionId, null);
      return true;
    });
    assert.equal(f.events.filter(event => event[0] === 'connect').length, 2);
    assert.deepEqual(f.attachments, []);
    const shouldEvaluate = ['wrong-session', 'close', 'exception'].includes(mode);
    assert.equal(f.commands.filter(command => command.method === 'Runtime.evaluate').length, +shouldEvaluate);
    if (!shouldEvaluate) assert.deepEqual(f.calls, []);
  });
}

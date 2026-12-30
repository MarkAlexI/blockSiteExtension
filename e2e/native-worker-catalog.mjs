import assert from 'node:assert/strict';
import { readNativeI18n, requireNativeI18n } from './native-i18n.mjs';

// Only an already exposed worker is observed, before the onInstalled UI wait.
// Close this worker-only CDP transport before any page cleanup or scenario;
// session restore and cold/idle observations never enter this prerequisite.
export async function requireWorkerCatalogBeforeCleanup(endpoint, readiness,
  { testInfo, browserWebSocketDebuggerUrl, Socket = globalThis.WebSocket } = {}) {
  if (!readiness.waitForInstall) return null;
  const workers = readiness.targets.filter(target => target.type === 'service_worker' &&
    /^chrome-extension:\/\/[a-p]{32}\/scripts\/service_worker\.js$/.test(target.url));
  assert.equal(workers.length, 1, 'one already exposed extension worker supplies native install readiness');
  const target = workers[0];
  const id = new URL(target.url).hostname;
  const url = new URL(target.webSocketDebuggerUrl);
  assert.equal(url.protocol, 'ws:');
  assert.equal(url.host, new URL(endpoint).host, 'worker CDP belongs to the owned browser');
  assert.equal(url.pathname, `/devtools/page/${target.id}`);
  const browserUrl = new URL(browserWebSocketDebuggerUrl);
  assert.equal(browserUrl.protocol, 'ws:');
  assert.equal(browserUrl.host, new URL(endpoint).host, 'browser CDP belongs to the owned browser');
  assert.match(browserUrl.pathname, /^\/devtools\/browser\/[a-zA-Z0-9-]+$/);
  assert.equal(typeof Socket, 'function', 'native worker prerequisite requires Node 22 WebSocket');

  assert.ok(Number.isFinite(readiness.timeout) && readiness.timeout > 0, 'bounded setup time required');
  return requireNativeI18n({ id, testInfo }, { async evaluate() {
    const deadline = Date.now() + readiness.timeout, attempts = [];
    for (let index = 0; index < 2; index++) {
      const timeout = Math.max(1, deadline - Date.now());
      try {
        // A fresh flattened session has itself stalled repeatedly. Use the
        // already validated, listed target's direct CDP route for the sole
        // silent-bootstrap replacement, never for a partial worker reply.
        const direct = index === 1;
        const observed = await observeCatalogTransport({ transportUrl: direct ? url : browserUrl,
          direct, target, timeout, Socket,
          bootstrapTimeout: index === 0 ? 2500 : null });
        attempts.push(observed.diagnostic);
        if (attempts.length > 1 && testInfo) await testInfo.attach('native-worker-catalog-transport', {
          contentType: 'application/json', body: JSON.stringify({ attempts, budgetMs: readiness.timeout })
        });
        return observed.value;
      } catch (error) {
        attempts.push(error.nativeReadiness);
        // One read-only reconnect, only after confirmed disconnection and before
        // any worker reply/evaluation. Keep the original overall setup budget.
        if (index === 0 && error.retryableBootstrap && error.nativeReadiness?.closed && Date.now() < deadline) continue;
        if (error.nativeReadiness) error.nativeReadiness.attempts = attempts.map(value => ({ ...value }));
        throw error;
      }
    }
  } }, 'native-worker-i18n-before-cleanup');
}

// Each attempt observes the same target and never reloads or restarts it.
async function observeCatalogTransport({ transportUrl, direct, target, timeout, bootstrapTimeout, Socket }) {
  const startedAt = Date.now(), socket = new Socket(transportUrl.href);
  return new Promise((resolve, reject) => {
    let settled = false, replied = false, value;
    let opened = false, sessionId = null, receivedMessages = 0, workerMessages = 0;
    let closing = false, closed = false, finalError = null;
    const loadedSessions = new Set(), commandsSent = [], packets = [];
    const probes = Object.fromEntries(['browserVersion', 'workerSchema', 'workerTarget']
      .map(name => [name, { state: direct && name !== 'workerSchema' ? 'not_requested' : 'pending' }]));
    let bootstrapTimer = null;
    let context = null, scriptLoaded = false, runtimeEnabled = false, resumed = false, evaluating = false;
    const diagnostic = () => ({ phase: 'worker-catalog', targetId: target.id, url: target.url,
      transport: direct ? 'direct-worker' : 'flattened-browser',
      node: process.version, undici: process.versions.undici ?? null,
      socketReadyState: typeof socket.readyState === 'number' ? socket.readyState : null,
      context, scriptLoaded, runtimeEnabled, resumed, evaluating, replied,
      opened, sessionId, commandsSent, receivedMessages, workerMessages, packets, probes, closed,
      timeoutMs: timeout, elapsedMs: Date.now() - startedAt });
    const complete = error => {
      if (settled) return;
      settled = true; clearTimeout(timer); clearTimeout(bootstrapTimer);
      if (error) { error.nativeReadiness = { ...diagnostic(), error: error.message }; reject(error); }
      else resolve({ value, diagnostic: diagnostic() });
    };
    const finish = error => {
      if (settled || closing) return;
      closing = true; finalError = error;
      socket.close(); // A replacement transport must wait for this close event.
    };
    const send = (id, method, params = {}, worker = true) => {
      const session = worker && !direct ? { sessionId } : {};
      const command = { id, method, params, ...session };
      commandsSent.push({ id, method, ...session });
      socket.send(JSON.stringify(command));
    };
    const evaluate = () => {
      if (settled || evaluating || !runtimeEnabled || !resumed || !scriptLoaded || !context) return;
      evaluating = true;
      send(3, 'Runtime.evaluate', { expression: `(${readNativeI18n.toString()})()`,
        contextId: context.id, returnByValue: true });
    };
    const timer = setTimeout(() => {
      const error = new Error('Native worker catalog prerequisite timed out');
      // Node's WebSocket may dispatch close synchronously while CONNECTING.
      // Publish the failure before close can settle the observation promise.
      finalError = error;
      if (!closing) { closing = true; socket.close(); }
      // The shared setup deadline also bounds a missing close handshake.
      complete(error);
    }, timeout);
    const armBootstrapDeadline = () => {
      if (bootstrapTimeout === null) return;
      bootstrapTimer = setTimeout(() => {
        // Only a silent, attached worker channel is replaceable. Partial native
        // progress, an evaluation, an empty catalog or a protocol error is not.
        if (settled || closing || !opened || !sessionId || workerMessages ||
            context || scriptLoaded || evaluating || replied) return;
        const error = new Error('Native worker catalog bootstrap channel stalled');
        error.retryableBootstrap = true;
        finish(error);
      }, Math.min(bootstrapTimeout, Math.max(1, (startedAt + timeout - Date.now()) / 3)));
    };
    const startBootstrap = () => {
      send(1, 'Runtime.enable'); send(2, 'Runtime.runIfWaitingForDebugger');
      // Root-side probes are meaningful only on the flattened browser route.
      if (!direct) send(4, 'Browser.getVersion', {}, false);
      send(5, 'Schema.getDomains');
      if (!direct) send(6, 'Target.getTargetInfo', { targetId: target.id }, false);
      armBootstrapDeadline();
    };
    socket.addEventListener('error', () => finish(new Error('Native worker catalog transport failed')));
    socket.addEventListener('close', () => {
      closed = true;
      complete(closing ? finalError : new Error('Native worker catalog transport closed before its reply'));
    });
    socket.addEventListener('open', () => {
      if (settled || closing) return;
      opened = true;
      if (direct) startBootstrap();
      else send(0, 'Target.attachToTarget', { targetId: target.id, flatten: true }, false);
    });
    socket.addEventListener('message', event => {
      if (settled || closing || replied) return;
      let packet;
      try { packet = JSON.parse(event.data); } catch (error) { finish(error); return; }
      receivedMessages++;
      if (packets.length < 32) packets.push({
        ...(typeof packet.id === 'number' ? { id: packet.id } : {}),
        ...(typeof packet.method === 'string' ? { method: packet.method } : {}),
        ...(typeof packet.sessionId === 'string' ? { sessionId: packet.sessionId } : {})
      });
      if (!direct && packet.id === 0 && !packet.sessionId) {
        if (packet.error || typeof packet.result?.sessionId !== 'string' || !packet.result.sessionId) {
          finish(new Error(`Native worker attach failed: ${JSON.stringify(packet.error || packet.result)}`)); return;
        }
        if (sessionId) { finish(new Error('Native worker attachment replied twice')); return; }
        sessionId = packet.result.sessionId;
        scriptLoaded = loadedSessions.has(sessionId); loadedSessions.clear();
        // Match Chromium 151 / Playwright's worker bootstrap: a V8 context can
        // precede extension bindings and module imports. The script-loaded
        // event can precede the attach reply when execution already finished.
        // These browser-side reads distinguish a live root/child CDP route
        // from an unresponsive renderer. Their replies never satisfy readiness
        // or count as worker bootstrap progress for the existing retry guard.
        startBootstrap(); return;
      }
      if (!direct && !sessionId) {
        if (packet.method === 'Inspector.workerScriptLoaded' && typeof packet.sessionId === 'string')
          loadedSessions.add(packet.sessionId);
        return;
      }
      if ((!direct && packet.method === 'Target.detachedFromTarget' && packet.params?.sessionId === sessionId) ||
          (direct && packet.method === 'Inspector.detached' && packet.sessionId === undefined)) {
        finish(new Error('Native worker detached before catalog observation completed')); return;
      }
      const probeName = { 4: 'browserVersion', 5: 'workerSchema', 6: 'workerTarget' }[packet.id];
      if (probeName) {
        if (direct ? packet.sessionId !== undefined :
          packet.id === 5 ? packet.sessionId !== sessionId : !!packet.sessionId) return;
        if (probes[probeName].state !== 'pending') return;
        const value = readProbeValue(probeName, packet.result, target);
        probes[probeName] = packet.error ? { state: 'error',
          error: String(packet.error.message || 'CDP probe failed').slice(0, 500) } :
          value === null ? { state: 'malformed' } : { state: 'replied', value };
        return;
      }
      if (direct ? packet.sessionId !== undefined : packet.sessionId !== sessionId) return;
      workerMessages++;
      if (packet.method === 'Runtime.executionContextCreated') {
        const candidate = packet.params?.context;
        if (candidate?.auxData?.isDefault === false) return;
        if (!Number.isInteger(candidate?.id)) { finish(new Error('Native worker supplied no execution context id')); return; }
        if (context && context.id !== candidate.id) { finish(new Error('Native worker exposed multiple default contexts')); return; }
        context = { id: candidate.id, uniqueId: candidate.uniqueId, origin: candidate.origin };
        evaluate(); return;
      }
      if ((packet.method === 'Runtime.executionContextDestroyed' && packet.params?.executionContextId === context?.id) ||
          packet.method === 'Runtime.executionContextsCleared') {
        finish(new Error('Native worker execution context was destroyed before catalog observation completed')); return;
      }
      if (packet.method === 'Inspector.workerScriptLoaded') { scriptLoaded = true; evaluate(); return; }
      if (![1, 2, 3].includes(packet.id)) return;
      if (packet.error || packet.result?.exceptionDetails) {
        finish(new Error(`Native worker catalog evaluation failed: ${JSON.stringify(packet.error || packet.result.exceptionDetails)}`)); return;
      }
      if (packet.id === 1) { runtimeEnabled = true; evaluate(); return; }
      if (packet.id === 2) { resumed = true; evaluate(); return; }
      if (!evaluating) {
        finish(new Error('Native worker catalog reply preceded evaluation')); return;
      }
      if (!packet.result?.result?.value || typeof packet.result.result.value !== 'object') {
        finish(new Error('Native worker catalog evaluation returned no snapshot')); return;
      }
      value = packet.result.result.value; replied = true;
      finish(null); // Resolve only after Chrome confirms disconnection.
    });
  });
}

// Retain only bounded protocol metadata, not complete browser responses.
function readProbeValue(name, result, target) {
  const text = value => typeof value === 'string' && value.length <= 500;
  if (name === 'browserVersion') {
    const { product, revision, protocolVersion } = result || {};
    return [product, revision, protocolVersion].every(text) ? { product, revision, protocolVersion } : null;
  }
  if (name === 'workerSchema') {
    const domains = result?.domains;
    if (!Array.isArray(domains) || domains.length > 32 ||
        !domains.every(domain => domain && text(domain.name) && text(domain.version))) return null;
    return domains.map(({ name, version }) => ({ name, version }));
  }
  const info = result?.targetInfo;
  if (info?.targetId !== target.id || info?.url !== target.url || info?.type !== 'service_worker' ||
      typeof info.attached !== 'boolean') return null;
  return { targetId: info.targetId, type: info.type, url: info.url, attached: info.attached };
}

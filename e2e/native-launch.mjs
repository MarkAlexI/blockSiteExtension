import { createNativeDebuggerObserver, waitForNativeDebugger } from './native-debugger-endpoint.mjs';
import { spawn } from 'node:child_process';
import { NATIVE_ACTIVITY_ARGS, createNativeActivityLog } from './native-activity.mjs';

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const isInstallPage = target => target.type === 'page' &&
  /^chrome-extension:\/\/[^/]+\/options\/options\.html(?:[?#]|$)/.test(target.url);

export async function targetsAt(endpoint, { timeout = 1000 } = {}) {
  const response = await fetch(`${endpoint}/json/list`, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`Native Chromium target discovery: HTTP ${response.status}`);
  const targets = await response.json();
  if (!Array.isArray(targets)) throw new Error('Native Chromium target discovery returned no list');
  return targets;
}

// Only called on the browser process/profile owned by this fixture. Clear the
// restored pages before connectOverCDP: a page with an unresponsive renderer
// must not block Playwright's page initialization. Keep one fresh blank tab.
export async function prepareNativePages(endpoint, {
  waitForInstall = false, installTitle, timeout = 15_000, restoreSession = false, blankPageCount = 1,
  beforeInstallReady, beforePageCleanup,
  now = Date.now, sleep = pause, discoverTargets = targetsAt
} = {}) {
  if (!Number.isInteger(blankPageCount) || blankPageCount < 1 || blankPageCount > 6) {
    throw new Error('Invalid native blank page count');
  }
  if (restoreSession && blankPageCount !== 1) throw new Error('Session restoration cannot preallocate blank pages');
  // A startup-restore scenario must observe Chrome's original restored tabs.
  // Never create a keeper, close a target or reload a document on this path.
  if (restoreSession) {
    if (waitForInstall) throw new Error('Session restoration requires an already installed profile');
    return { preserved: true, remainingTargets: await discoverTargets(endpoint) };
  }
  if (waitForInstall && (typeof installTitle !== 'string' || !installTitle.trim() || installTitle === 'header')) {
    throw new Error('Native Chromium install readiness requires the installed English header message');
  }
  const setupStartedAt = now();
  let deadline = setupStartedAt + timeout, documentStartedAt = setupStartedAt;
  const preparationPhases = [];
  const targetDiscovery = { attempts: 0, transientFailures: [] };
  const readTargets = async () => {
    let lastError, timedOut = false;
    while (now() < deadline) {
      const remaining = deadline - now();
      if (remaining <= 0) break;
      // Keep the initial quick probe, but do not keep canceling a cold read
      // every second. After a timeout let one observation use the remaining
      // phase budget. Neither a retry nor a valid response renews the deadline.
      const timeoutMs = timedOut ? remaining : Math.min(1000, remaining);
      const readStartedAt = now();
      targetDiscovery.attempts++;
      try {
        const targets = await discoverTargets(endpoint, { timeout: timeoutMs });
        targetDiscovery.lastRead = { timeoutMs, elapsedMs: now() - readStartedAt, outcome: 'replied' };
        if (now() < deadline) return targets;
        break;
      } catch (error) {
        const code = error.cause?.code ?? error.code;
        // Continue only a read-only startup observation. Scenario bodies,
        // mutations and the strict idle/cold-worker observers never use this.
        if (!['TimeoutError', 'AbortError'].includes(error.name) &&
            !['ECONNREFUSED', 'ECONNRESET', 'UND_ERR_SOCKET', 'UND_ERR_CONNECT_TIMEOUT'].includes(code)) throw error;
        lastError = error;
        timedOut ||= ['TimeoutError', 'AbortError'].includes(error.name);
        const failure = { name: error.name, code: typeof code === 'string' ? code : null,
          timeoutMs, elapsedMs: now() - readStartedAt };
        targetDiscovery.lastRead = { ...failure, outcome: 'failed' };
        targetDiscovery.transientFailures.push(failure);
      }
      await sleep(Math.min(100, Math.max(0, deadline - now())));
    }
    const error = new Error('Native Chromium startup target discovery exceeded the setup deadline', { cause: lastError });
    error.nativeReadiness = { phase: 'target-discovery', budgetMs: timeout,
      elapsedMs: now() - setupStartedAt, phaseElapsedMs: now() - documentStartedAt,
      preparationPhases, ...targetDiscovery };
    throw error;
  };
  let targets = await readTargets();
  let installReady = null;
  if (waitForInstall && beforeInstallReady) {
    // A restored Options title is not a worker readiness signal. Observe the
    // already exposed worker before waiting for the new onInstalled view.
    while (!targets.some(target => target.type === 'service_worker' &&
      /^chrome-extension:\/\/[^/]+\/scripts\/service_worker\.js$/.test(target.url))) {
      if (now() >= deadline) throw new Error('Native Chromium install worker not observed before the setup deadline');
      await sleep(Math.min(100, Math.max(0, deadline - now())));
      targets = await readTargets();
    }
    await beforeInstallReady({ targets, waitForInstall, timeout: Math.max(1, deadline - now()) });
    const confirmedAt = now();
    if (confirmedAt >= deadline) {
      const error = new Error('Native Chromium worker catalog exceeded its setup phase deadline');
      error.nativeReadiness = { phase: 'worker-catalog', budgetMs: timeout,
        elapsedMs: confirmedAt - setupStartedAt, preparationPhases };
      throw error;
    }
    preparationPhases.push({ phase: 'worker-catalog', budgetMs: timeout, elapsedMs: confirmedAt - setupStartedAt });
    // A real worker catalog and a localized Options document are independent
    // prerequisites. Start the document's bounded phase only after the worker
    // has passed; read-only polls never renew either deadline. No relaunch or
    // page reload can substitute for either completion signal.
    documentStartedAt = confirmedAt;
    deadline = confirmedAt + timeout;
    targets = await readTargets();
  }
  while (waitForInstall) {
    const pages = targets.filter(isInstallPage);
    const untranslated = pages.find(page => page.title === 'header');
    if (untranslated) {
      throw new Error(`Native Chromium install localization failed before page cleanup: ${JSON.stringify(untranslated)}`);
    }
    const target = pages.find(page => page.title === installTitle) || pages[0];
    if (target?.title === installTitle) {
      installReady = { id: target.id, title: target.title, expectedTitle: installTitle };
      preparationPhases.push({ phase: 'install-document', budgetMs: timeout, elapsedMs: now() - documentStartedAt });
      break;
    }
    if (now() >= deadline) {
      const reason = target ? 'install localization not completed' : 'install page not observed';
      const error = new Error(`Native Chromium ${reason}: ${JSON.stringify(targets)}`);
      error.nativeReadiness = { phase: 'install-document', budgetMs: timeout,
        elapsedMs: now() - documentStartedAt, preparationPhases };
      throw error;
    }
    await sleep(Math.min(100, Math.max(0, deadline - now())));
    // Let the existing install/localization assertion report its own deadline.
    if (now() < deadline) targets = await readTargets();
  }
  // onInstalled creates Options only after initializeExtension and the host
  // permission check finish. is_migrated_to_local alone is an earlier marker.
  // Page creation does not finish its first native i18n IPC. Options sets its
  // title through t('header'); observe that real catalog value before closing
  // the fresh view. A literal key is an error, never a readiness fallback.
  const installObserved = targets.some(isInstallPage);
  // A persistent installer is still attached while onInstalled and the first
  // native i18n IPC finish. Disconnect it only after that observation, and
  // before any HTTP target mutation. Keep the same readiness/cleanup deadline.
  await beforePageCleanup?.({ targets, installReady, timeout: Math.max(1, deadline - now()) });
  // A restored about:blank renderer can also be stale. Create the keeper before
  // closing any old target so headed Chrome never loses its last browser window.
  const createBlank = async () => {
    const remaining = blankPageCount > 1 ? deadline - now() : 1000;
    if (remaining <= 0) throw new Error('Native Chromium blank page creation exceeded the setup deadline');
    const response = await fetch(`${endpoint}/json/new?about:blank`, {
      method: 'PUT', signal: AbortSignal.timeout(Math.min(1000, remaining))
    });
    if (!response.ok) throw new Error(`Native Chromium blank page creation: HTTP ${response.status}`);
    const target = await response.json();
    if (!target.id || target.type !== 'page' || target.url !== 'about:blank') {
      throw new Error(`Native Chromium unexpected blank page: ${JSON.stringify(target)}`);
    }
    return target;
  };
  const keeper = await createBlank();
  if (blankPageCount > 1 && targets.some(target => target.id === keeper.id)) {
    throw new Error('Native Chromium duplicate blank page identity');
  }
  targets = await readTargets();
  const closedTargets = [];
  do {
    for (const target of targets.filter(target => target.type === 'page' && target.id !== keeper.id)) {
      const response = await fetch(`${endpoint}/json/close/${encodeURIComponent(target.id)}`, {
        signal: AbortSignal.timeout(1000)
      });
      if (!response.ok && response.status !== 404) {
        throw new Error(`Native Chromium page cleanup: HTTP ${response.status} (${target.url})`);
      }
      closedTargets.push({ id: target.id, url: target.url });
    }
    targets = await readTargets();
    if (!targets.some(target => target.type === 'page' && target.id !== keeper.id)) break;
    if (now() >= deadline) throw new Error(`Native Chromium page cleanup timed out: ${JSON.stringify(targets)}`);
    await sleep(100);
  } while (true);
  if (!targets.some(target => target.type === 'page' && target.id === keeper.id && target.url === 'about:blank')) {
    throw new Error('Native Chromium page cleanup lost the last blank browser tab');
  }
  // A reader test can need several independent real tabs. Create them while
  // no Playwright renderer session is attached (before any reader is opened).
  // Each creation is a single mutation; never retry on an ambiguous reply.
  const keepers = [keeper];
  while (keepers.length < blankPageCount) {
    const target = await createBlank();
    if (keepers.some(item => item.id === target.id) || closedTargets.some(item => item.id === target.id)) {
      throw new Error('Native Chromium duplicate blank page identity');
    }
    keepers.push(target);
  }
  if (blankPageCount > 1) {
    targets = await readTargets();
    const pages = targets.filter(target => target.type === 'page');
    if (pages.length !== keepers.length || !keepers.every(keeper =>
      pages.some(page => page.id === keeper.id && page.url === 'about:blank'))) {
      throw new Error('Native Chromium preallocated blank pages are not all present and fresh');
    }
  }
  return { installObserved, installReady, keeper, keepers, closedTargets, remainingTargets: targets, targetDiscovery, preparationPhases };
}

export function nativeChromiumArgs({ profile, port, headless, args = [], activityLog = false, restoreSession = false }) {
  return [...args, `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`,
    '--remote-debugging-address=127.0.0.1', '--no-first-run', '--no-default-browser-check',
    '--disable-component-extensions-with-background-pages', '--disable-default-apps',
    '--no-sandbox', '--disable-dev-shm-usage', '--lang=en-US', '--window-size=1280,900',
    ...(activityLog ? NATIVE_ACTIVITY_ARGS : []), ...(headless ? ['--headless=new'] : []),
    ...(restoreSession ? ['--restore-last-session'] : ['about:blank'])];
}

// Launch outside Playwright so its default CDP client cannot emulate page focus.
// Keep the fixture's explicit user-data-dir across restart.
export async function launchNativeChromium(config) {
  const startupBudgetMs = 15000;
  const startedAt = Date.now();
  const activity = config.activityLog ? createNativeActivityLog() : null;
  const endpoint = `http://127.0.0.1:${config.port}`;
  const debuggerObserver = createNativeDebuggerObserver({ endpoint, deadline: startedAt + startupBudgetMs });
  const child = spawn(config.executablePath, nativeChromiumArgs(config), {
    stdio: ['ignore', 'ignore', 'pipe'], env: config.env
  });
  let failure = null, stderr = '';
  child.on('error', error => { failure = error; });
  child.stderr.on('data', chunk => {
    activity?.push(chunk); debuggerObserver.push(chunk); stderr = (stderr + chunk).slice(-16000);
  });
  child.stderr.once('end', () => { activity?.finish(); debuggerObserver.finish(); });
  const exited = new Promise(resolve => child.once('close', resolve));
  const discovery = { attempts: 0, last: null };
  const owner = { endpoint, activity, async waitForExit(timeout = 5000) {
    let timer;
    try {
      await Promise.race([exited, new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Native Chromium did not exit after Browser.close')), timeout);
      })]);
    } finally { clearTimeout(timer); }
    return { pid: child.pid, exitCode: child.exitCode, signalCode: child.signalCode, observedAt: Date.now() };
  }, async diagnostics() {
    let targets;
    try { targets = await targetsAt(endpoint); }
    catch (error) { targets = { error: String(error) }; }
    return { pid: child.pid, exitCode: child.exitCode, signalCode: child.signalCode,
      stderr, webSocketDebuggerUrl: owner.webSocketDebuggerUrl, debuggerReadiness: owner.debuggerReadiness, targets };
  }, async close() {
    if (child.exitCode !== null || child.signalCode !== null || failure) { await exited; return; }
    child.kill('SIGTERM');
    let timer;
    try { await Promise.race([exited, new Promise(resolve => { timer = setTimeout(() => { child.kill('SIGKILL'); resolve(); }, 5000); })]); }
    finally { clearTimeout(timer); }
    await exited;
  } };
  try {
    const ready = await waitForNativeDebugger({ endpoint, startedAt, timeout: startupBudgetMs, observer: debuggerObserver, discovery,
      getFailure: () => failure, getExit: () => ({ exitCode: child.exitCode, signalCode: child.signalCode }),
      getStderr: () => stderr });
    owner.webSocketDebuggerUrl = ready.url;
    owner.debuggerReadiness = { ...ready, elapsedMs: ready.at - startedAt };
    return owner;
  } catch (error) {
    // Capture the owned process before cleanup, including silent startup
    // failures. A later fixture has no owner when this function never returned.
    error.nativeStartup = { pid: child.pid, executablePath: config.executablePath,
      endpoint, startedAt, elapsedMs: Date.now() - startedAt, exitCode: child.exitCode,
      signalCode: child.signalCode, stderr, discovery,
      debuggerEndpoint: { observed: debuggerObserver.current, rejected: debuggerObserver.rejected }, startupBudgetMs };
    await owner.close(); throw error;
  }
}

import { createStartupGateRuntime } from './startup-gate-runtime.mjs';
import { createNavigationCompletionRuntime } from './navigation-completion-runtime.mjs';
import { createFrameRequestResources } from './frame-request-scenarios.mjs';
import { createNavigationTraceResources } from './navigation-trace-scenarios.mjs';
import { createDnrPriorityResources } from './dnr-priority-scenarios.mjs';
import { createMainFramePriorityResources } from './dnr-main-frame-scenarios.mjs';
import { createAllowAllResources } from './dnr-allow-all-scenarios.mjs';
import { createHeaderResources } from './dnr-headers-scenarios.mjs';
import { createResponseResources } from './dnr-response-scenarios.mjs';
import { createPeerResources } from './dnr-peers-fixture.mjs';
import { chromium } from 'playwright';
import { test as base, expect } from 'playwright/test';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createServer } from 'node:net';
import { launchNativeChromium, targetsAt } from './native-launch.mjs';
import { interruptProfileBrowser } from './native-process-interruption.mjs';
import { connectPreparedNativeBrowser } from './native-connection.mjs';
import { installNativeStartupExtension, persistentStartupArgs, requiresNativeInstallReadiness, temporaryExtensionOptions } from './native-install.mjs';
import { observeNativeIdleWake } from './native-idle.mjs';
import { observeColdWorker, evaluateColdProducer } from './native-cold-message.mjs';
import { triggerColdMessages } from './cold-message.mjs';
import { nativeStorageWrite, nativeWakeAlarms } from './native-activity.mjs';
import { extensionWorker } from './extension-worker.mjs';
import { waitForPreseedStartup } from './preseed-startup.mjs';
import { readNativeI18n, requireNativeI18n } from './native-i18n.mjs';
import { requireWorkerCatalogBeforeCleanup } from './native-worker-catalog.mjs';
import { READER_TAB_COUNT, usesPreparedReaderTabs, preparedReaderTabs } from './prepared-reader-tabs.mjs';
import { readNativeAudioOutput } from './native-audio-output.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expectedVersion } from './target-version.mjs';
import { frameFixtureHtml } from './frame-fixture.mjs';
import { cleanupDeadline, closeNativeResources } from './bounded-cleanup.mjs';
import { startNoVarySearchFixture } from './no-vary-search-fixture.mjs';
import { readProPanelReadiness } from './pro-panel-readiness.mjs';
import { PROTECTED_SERIALIZATION_HOSTS } from './url-serialization-evidence.mjs';

const directory = path.dirname(fileURLToPath(import.meta.url));
const extensionPath = path.resolve(process.env.BD_EXTENSION_PATH || path.join(directory, '..'));
const VERIFY_URL = 'https://blockdistraction.com/api/verifyKey';
const TELEMETRY_URL = 'https://blockdistraction.com/api/telemetry';
export const TEST_KEY = 'BD-E2E-VALID-KEY';
export const SITE = 'http://usage.bd-e2e.test';
export const LISTS = [
  { id: 'general', name: 'General', disabledCategories: [] },
  { id: 'list-1', name: 'Study', disabledCategories: [] },
  { id: 'list-2', name: 'Work', disabledCategories: [] }
];
export const assignment = (listId = 'general', minutes = 10) => ({
  listId, disabledByUser: false, blockingMode: 'daily_limit', schedule: null, dailyLimit: { minutes }
});
export const dailyRule = (id = 21, listId = 'general') => ({
  id, blockURL: 'usage.bd-e2e.test', redirectURL: '', category: 'social', isWhitelist: false,
  assignments: [assignment(listId)]
});
export const basicPayload = blockURL => ({
  blockURL, redirectURL: '', category: 'social',
  assignment: { listId: 'general', blockingMode: 'always', schedule: null, dailyLimit: null }
});
export const paidPayload = blockURL => ({ ...basicPayload(blockURL), assignment: assignment() });

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

export async function send(page, type, payload = {}) {
  return page.evaluate(async message => {
    return new Promise((resolve, reject) => chrome.runtime.sendMessage(message, response => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message)); else resolve(response);
    }));
  }, { type, payload });
}

export async function openProPanel(page) {
  await page.locator('#proBtn').click();
  // Observe full expansion before the single action inside the panel. Native
  // scrollIntoView can scroll an overflow:hidden ancestor while it is opening;
  // its changing scroll offset can move the button between mouse down and up.
  await expect.poll(() => page.evaluate(readProPanelReadiness), {
    message: 'Pro panel fully expanded and animation settled before its controls are used'
  }).toEqual({ open: true, inert: false, fullyExpanded: true, animating: false });
}

export async function addUi(page, blockURL, { dailyMinutes = null } = {}) {
  await page.locator('#add-rule').click();
  const row = page.locator('#rules-container tr').filter({ has: page.locator('.save-btn') });
  await expect(row).toHaveCount(1);
  await row.locator('td').nth(0).locator('input').fill(blockURL);
  if (dailyMinutes !== null) {
    await row.locator('.blocking-mode-select').selectOption('daily_limit');
    await row.locator('.daily-limit-minutes').fill(String(dailyMinutes));
  }
  await expect(row.locator('td').nth(0).locator('input')).toHaveValue(blockURL);
  if (dailyMinutes !== null) await expect(row.locator('.daily-limit-minutes')).toHaveValue(String(dailyMinutes));
  await row.locator('.save-btn').click();
  await expect(page.locator('#rules-container tr[data-rule-id]').filter({ hasText: blockURL })).toHaveCount(1);
  await expect.poll(async () => page.evaluate(async blockURL => {
    const stored = (await chrome.storage.local.get('rules')).rules.find(rule => rule.blockURL === blockURL);
    const assignment = stored?.assignments?.find(item => item.listId === 'general');
    return { exists: Boolean(stored), url: stored?.blockURL, list: assignment?.listId,
      mode: assignment?.blockingMode, minutes: assignment?.dailyLimit?.minutes ?? null };
  }, blockURL)).toEqual({ exists: true, url: blockURL, list: 'general',
    mode: dailyMinutes === null ? 'always' : 'daily_limit', minutes: dailyMinutes });
}

export class ExtensionHarness {
  constructor(profile, testInfo, manifest, source = extensionPath) {
    this.extensionPath = source;
    this.profile = profile;
    this.testInfo = testInfo;
    this.manifest = manifest;
    this.context = null;
    this.worker = null;
    this.options = [];
    this.pageErrors = [];
    this.verificationCalls = [];
    this.telemetryCalls = [];
    this.telemetryHandler = async () => ({ status: 202, body: { ok: true } });
    this.verificationHandler = async () => ({ status: 200, body: { isPro: true } });
    this.releaseVerification = null;
    this.traceStarted = false;
    this.installed = false;
  }

  async launch({ timezone = this.timezone, restoreSession = false,
    beforeExtensionProbe = null, afterPersistentInstall = null } = {}) {
    if (restoreSession && (!this.installed || !this.testInfo.tags.includes('@native-visibility') ||
        this.testInfo.project.use.headless !== false)) {
      throw new Error('Session restoration requires an installed, headed native profile');
    }
    if (afterPersistentInstall && (this.installed || this.testInfo.project.use.headless !== false)) {
      throw new Error('The early install hook requires a fresh, headed native profile');
    }
    const readerTabs = usesPreparedReaderTabs(process.platform, this.testInfo.tags);
    const persistentInstall = Boolean(afterPersistentInstall) || this.testInfo.tags.includes('@native-startup-restore');
    this.timezone = timezone;
    const nativeNetwork = this.nativeRedirectCacheFixture || this.prefetchFixture;
    // A unique test profile is mandatory. Never connect to a personal browser.
    const extensionOptions = temporaryExtensionOptions(this.extensionPath);
    const launchOptions = {
      ...extensionOptions,
      channel: 'chromium',
      executablePath: process.env.BD_CHROMIUM_BINARY || undefined,
      headless: this.testInfo.project.use.headless !== false,
      locale: 'en-US',
      // Process TZ reaches pages and the MV3 worker without a Date/API shim.
      env: timezone ? { ...process.env, TZ: timezone } : undefined,
      viewport: { width: 1280, height: 900 },
      args: [...extensionOptions.args,
        ...(this.dnrPeerResources ? ['--enable-unsafe-extension-debugging'] : []),
        ...(this.navigationCompletionFixture?.tls ? [
          `--ignore-certificate-errors-spki-list=${this.navigationCompletionFixture.tls.spki}`
        ] : []),
        ...(nativeNetwork ? [
          `--ignore-certificate-errors-spki-list=${nativeNetwork.spki}`,
          `--host-resolver-rules=${nativeNetwork.hostResolverRules}`, '--no-proxy-server'
        ] : []),
        // Restored pages and startup alarms run before Playwright routes exist.
        // This dedicated scenario cannot contact the production license host.
        ...(persistentInstall ?
          ['--host-resolver-rules=MAP *.bd-e2e.test 127.0.0.1, MAP blockdistraction.com ~NOTFOUND'] : []),
        ...(this.testInfo.tags.includes('@native-url-serialization') ? [
          ['--host-resolver-rules=MAP *.bd-e2e.test 127.0.0.1, MAP *.bd-e2e.test. 127.0.0.1, MAP blockdistraction.com ~NOTFOUND',
            ...(this.testInfo.tags.includes('@native-protected-serialization') ?
              PROTECTED_SERIALIZATION_HOSTS.map(host => 'MAP ' + host + ' 127.0.0.1') : [])].join(', '),
          '--no-proxy-server'
        ] : []),
        ...(process.env.BD_E2E_DISABLE_GPU === '1' ? ['--disable-gpu'] : [])]
    };
    // Native-locale scenarios and macOS acceptance finish the first native
    // locale IPC before Playwright attaches renderers. The ordinary persistent
    // context path can leave an empty native bundle in both pages and worker.
    // The peers fixture installs/removes only its generated helper extensions.
    // Extensions.* requires the pipe used by launchPersistentContext. It does
    // not need native visibility; all counted budgets are inactive invariants.
    if (!this.dnrPeerResources && (afterPersistentInstall || process.platform === 'darwin' || this.testInfo.tags.includes('@native-visibility') ||
        this.testInfo.tags.includes('@native-i18n'))) {
      // A second CDP session cannot release the visibility capture handle
      // held by Playwright's original session. Use the documented noDefaults
      // connection on this fixture's isolated persistent profile.
      const port = await freePort();
      const startupArgs = persistentInstall ? persistentStartupArgs(launchOptions.args) : launchOptions.args;
      const waitForInstall = requiresNativeInstallReadiness({ installed: this.installed, args: startupArgs });
      try {
        this.nativeOwner = await launchNativeChromium({
          executablePath: launchOptions.executablePath || chromium.executablePath(),
          profile: this.profile, port, headless: launchOptions.headless,
          args: startupArgs, env: launchOptions.env,
          activityLog: this.testInfo.tags.includes('@native-activity-log'), restoreSession
        });
      } catch (error) {
        try {
          await this.testInfo.attach('native-process-startup-failure', { contentType: 'application/json',
            body: JSON.stringify(error.nativeStartup ?? { error: String(error) }) });
        } catch (diagnosticError) {
          this.testInfo.annotations.push({ type: 'diagnostic', description: String(diagnosticError) });
        }
        throw error;
      }
      let setupStage = 'install, prepare pages and connect';
      try {
        // --lang=en-US falls back to the installed English catalog. The real
        // Options title proves its native translation completed; fetching or
        // replacing translations in the renderer would hide an empty bundle.
        // CLI relaunches install again too. The profile's seeded/installed flag
        // cannot bypass the same native-localization barrier on restart.
        const installTitle = waitForInstall ? JSON.parse(await readFile(
          path.join(this.extensionPath, '_locales', 'en', 'messages.json'), 'utf8')).header?.message : undefined;
        this.nativeBrowser = await connectPreparedNativeBrowser(chromium, this.nativeOwner, {
          install: persistentInstall && !this.installed ? async browser => {
            setupStage = 'persistent native installation';
            this.nativeInstallMessages = [];
            // Observe setup errors while the installer owns the native CDP
            // sessions. Later HTTP snapshots cannot recover worker console.
            const [installContext] = browser.contexts();
            installContext.on('console', message => {
              if (!['error', 'warning'].includes(message.type())) return;
              this.nativeInstallMessages.push({ type: message.type(), text: message.text().slice(0,4000) });
              if (this.nativeInstallMessages.length > 50) this.nativeInstallMessages.shift();
            });
            const { pid } = await this.nativeOwner.diagnostics();
            await this.beforePersistentInstall?.(browser, { browserPid: pid });
            this.startupInstallation = await installNativeStartupExtension(browser, this.extensionPath, this.manifest.version,
              15000, { browserPid: pid });
            await this.testInfo.attach('native-persistent-install', {
              contentType: 'application/json', body: JSON.stringify(this.startupInstallation)
            });
            if (afterPersistentInstall) {
              setupStage = 'first Popup before install readiness';
              await afterPersistentInstall(installContext, { browserPid: pid, id: this.startupInstallation.id });
            }
            setupStage = 'wait for localized install view before installer disconnect';
          } : undefined,
          // Standard UI scenarios keep Playwright's normal focus, input and
          // download behavior. Only native visibility/lifecycle probes disable
          // those defaults. External process launch is independent of this.
          noDefaults: this.testInfo.tags.includes('@native-visibility'),
          prepareOptions: { waitForInstall, installTitle, restoreSession,
            blankPageCount: readerTabs ? READER_TAB_COUNT : 1,
            beforeInstallReady: readiness => requireWorkerCatalogBeforeCleanup(this.nativeOwner.endpoint,
              readiness, { testInfo: this.testInfo,
                browserWebSocketDebuggerUrl: this.nativeOwner.webSocketDebuggerUrl }) },
          onPrepared: prepared => this.testInfo.attach('native-pages-before-cdp', {
            contentType: 'application/json', body: JSON.stringify(prepared)
          })
        });
        setupStage = 'select native default context';
        [this.context] = this.nativeBrowser.contexts();
        expect(this.context, 'native default browser context').toBeTruthy();
        if (readerTabs) {
          this.readerTabBank = preparedReaderTabs(this.context.pages());
        }
        // Keep a blank tab while closing the install/onboarding tabs below.
        // Native headed Chrome can quit when its last browser window closes.
        if (!readerTabs && !restoreSession && !this.context.pages().some(page => page.url() === 'about:blank')) await this.context.newPage();
        setupStage = 'start tracing and configure routes';
        await this.configureContext();
      } catch (error) {
        try {
          await this.testInfo.attach('native-cdp-setup-failure', {
            contentType: 'application/json', body: JSON.stringify({
              ...await this.nativeOwner.diagnostics(), setupStage, error: String(error),
              installation: this.startupInstallation ?? null,
              nativeInstallationFailure: error.nativeInstallation ?? null,
              readinessFailure: error.nativeReadiness ?? null,
              installMessages: this.nativeInstallMessages ?? [],
              connected: this.nativeBrowser?.isConnected() ?? false
            })
          });
        } catch (diagnosticError) {
          this.testInfo.annotations.push({ type: 'diagnostic', description: String(diagnosticError) });
        }
        throw error;
      }
    } else {
      this.context = await chromium.launchPersistentContext(this.profile, launchOptions);
      await this.configureContext();
    }
    // Optional observation in the same owned persistent profile, before the
    // harness selects/evaluates the production worker or opens a fresh UI.
    if (beforeExtensionProbe) {
      expect(this.installed && this.nativeOwner && this.startupInstallation,
        'pre-probe navigation requires a permanently installed native profile restart').toBeTruthy();
      await beforeExtensionProbe();
    }
    const { worker, identity } = await extensionWorker(this.context, this.manifest);
    this.worker = worker;
    this.id = identity.id;
    if (process.platform === 'darwin' || this.testInfo.tags.includes('@native-i18n')) {
      await requireNativeI18n(this, worker, 'native-i18n-startup');
    }
    if (this.startupInstallation) expect(identity.id, 'same permanently registered unpacked extension').toBe(this.startupInstallation.id);
    await this.testInfo.attach('extension-worker', { contentType: 'application/json',
      body: JSON.stringify({ url: worker.url(), ...identity,
        observedWorkers: this.context.serviceWorkers().map(item => item.url()) }) });
    await expect.poll(async () => this.worker.evaluate(async () =>
      (await chrome.storage.local.get('is_migrated_to_local')).is_migrated_to_local), { timeout: 20_000 }).toBe(true);
    if (!this.installed && !this.nativeOwner) {
      // This real onInstalled page is created after the full initialization.
      // Seeding at the earlier migration marker can race startup usage pruning.
      const installUrl = `chrome-extension://${this.id}/options/options.html`;
      await expect.poll(() => this.context.pages().some(page => page.url() === installUrl), {
        timeout: 20_000, message: 'fresh install initialization completed before fixture seed'
      }).toBe(true);
    }
    for (const page of this.context.pages()) {
      if (restoreSession) page.on('pageerror', error => this.pageErrors.push(error.message));
      else if (page.url() !== 'about:blank') await page.close();
    }
    this.installed = true;
  }

  async configureContext() {
    // DOM snapshot setup evaluates scripts in renderers. The cold audio probes
    // must observe activation without that framework observer; retain images,
    // sources and the CDP activation evidence for their trace.
    this.traceOptions = { screenshots: true,
      snapshots: !this.testInfo.tags.includes('@native-no-activation'), sources: true };
    await this.context.tracing.start(this.traceOptions);
    this.traceStarted = true;
    // Even a route.continue() handler disables HTTP caching. Native cache and
    // prefetch tests use loopback TLS; launch DNS rules prevent production access.
    if (this.prefetchFixture || this.nativeRedirectCacheFixture) return;
    await this.context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (this.navigationFixture?.owns(url)) return route.continue();
      if (this.startupFixture?.owns(url)) return route.continue();
      if (url.href === TELEMETRY_URL) {
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204,
          headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS',
            'access-control-allow-headers': 'Content-Type' } });
        if (request.method() !== 'POST') return route.abort();
        const payload = request.postDataJSON();
        this.telemetryCalls.push({ payload, serviceWorker: Boolean(request.serviceWorker()) });
        const reply = await this.telemetryHandler(payload);
        return route.fulfill({ status: reply.status, contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(reply.body) });
      }
      if (url.href === VERIFY_URL) {
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204,
          headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS',
            'access-control-allow-headers': 'Content-Type' } });
        const data = request.postDataJSON();
        // Only dummy keys seeded by this suite are accepted by the mock.
        if (data?.key !== TEST_KEY) return route.abort();
        this.verificationCalls.push({ version: data.version, serviceWorker: Boolean(request.serviceWorker()) });
        const reply = await this.verificationHandler();
        return route.fulfill({ status: reply.status, contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(reply.body) });
      }
      if (url.protocol === 'http:' && url.hostname.endsWith('.bd-e2e.test')) {
        return route.fulfill({ status: 200, contentType: 'text/html', body:
          frameFixtureHtml(url.href) || '<!doctype html><html><head><title>BD E2E fixture</title></head><body><h1>BD E2E fixture</h1><p>Local synthetic page.</p></body></html>' });
      }
      if (['chrome-extension:', 'about:', 'data:'].includes(url.protocol)) return route.continue();
      if (this.allowNativeUpgradeManager && url.protocol === 'chrome:') return route.continue();
      if (this.testInfo.tags.includes('@native-frame-processes') && url.protocol === 'chrome:' &&
          ['process-internals', 'resources'].includes(url.hostname)) return route.continue();
      // No production requests, purchases or real licenses are involved.
      return route.abort();
    });
  }

  async idleUntilAlarm({ alarmName = 'update_scheduled_rules', batch = null } = {}) {
    expect(this.nativeOwner, 'idle observation requires an independently owned native browser').toBeTruthy();
    await this.saveTrace('before-idle-trace');
    for (const page of this.context.pages()) {
      if (page.url() !== 'about:blank') await page.close();
    }
    const before = await this.nativeOwner.diagnostics();
    const workerUrl = this.worker.url();
    expect(before.targets.filter(target => target.type === 'service_worker' && target.url === workerUrl)).toHaveLength(1);
    const probe = await this.worker.evaluate(async batch => {
      if (batch) {
        for (const name of batch.names) await chrome.alarms.create(name, {
          when: batch.when, ...(name === 'update_scheduled_rules' ? { periodInMinutes: 1 } : {})
        });
      }
      const token = crypto.randomUUID();
      globalThis.__bdIdleLifetime = token;
      await chrome.storage.session.set({ __bdIdleLifetime: token });
      const alarms = await chrome.alarms.getAll();
      return { token, lastApiAt: Date.now(), alarms };
    }, batch);
    const minuteAlarm = probe.alarms.find(item => item.name === 'update_scheduled_rules');
    expect(minuteAlarm?.periodInMinutes).toBe(1);
    const names = batch ? batch.names : [alarmName];
    const { alarm, wakeBefore } = nativeWakeAlarms(probe.alarms, names, probe.lastApiAt);
    if (batch) expect(alarm.scheduledTime).toBe(batch.when);
    let activityMarker = null;
    if (this.nativeOwner.activity) {
      // Wait for the browser log of this native session write as a stream
      // boundary. No extension API polling is used here or while detached.
      await expect.poll(() => {
        const logged = this.nativeOwner.activity.snapshot(this.id);
        expect(logged.errors).toEqual([]);
        const fence = logged.events.find(event => {
          const write = nativeStorageWrite(event);
          return write?.area === 'session' && write.values.__bdIdleLifetime === probe.token;
        });
        activityMarker = fence?.sequence ?? null;
        return activityMarker;
      }, { timeout: 5000, message: 'native activity log observed the session fence before detach' }).not.toBeNull();
    }
    const observation = { pid: before.pid, profile: this.profile, workerUrl,
      initialTargets: before.targets, probe, activityMarker, samples: [] };
    try {
      // connectOverCDP Browser.close closes its transport, not this native
      // launch owner. Do not close the persistent context or browser process.
      await this.nativeBrowser.close();
      this.context = this.nativeBrowser = this.worker = null;
      this.options = [];
      observation.detachedAt = Date.now();
      observation.cycle = await observeNativeIdleWake(this.nativeOwner.endpoint, workerUrl, {
        wakeAt: alarm.scheduledTime, lastApiAt: probe.lastApiAt,
        wakeBefore,
        onSample: sample => observation.samples.push(sample)
      });
      observation.after = await this.nativeOwner.diagnostics();
      expect(observation.after.pid).toBe(before.pid);
      expect(observation.after.exitCode).toBeNull();
      expect(observation.after.signalCode).toBeNull();
      expect(observation.after.webSocketDebuggerUrl).toBe(before.webSocketDebuggerUrl);
      // Reconnect only after HTTP discovery has observed both unload and wake.
      this.nativeBrowser = await chromium.connectOverCDP(this.nativeOwner.webSocketDebuggerUrl, {
        noDefaults: true, isLocal: true
      });
      [this.context] = this.nativeBrowser.contexts();
      expect(this.context).toBeTruthy();
      await this.configureContext();
      const { worker, identity } = await extensionWorker(this.context, this.manifest);
      expect(identity.id).toBe(this.id);
      this.worker = worker;
      const restored = await worker.evaluate(async () => ({
        global: globalThis.__bdIdleLifetime ?? null,
        session: (await chrome.storage.session.get('__bdIdleLifetime')).__bdIdleLifetime ?? null
      }));
      expect(restored).toEqual({ global: null, session: probe.token });
      observation.restored = restored;
      return { ...observation.cycle, alarm, activityMarker };
    } catch (error) {
      observation.error = error.stack || String(error);
      observation.after ??= await this.nativeOwner.diagnostics();
      throw error;
    } finally {
      await this.testInfo.attach('native-idle-wake', {
        contentType: 'application/json', body: JSON.stringify(observation)
      });
    }
  }

  async idleUntilMessages(producerPage, token) {
    expect(this.nativeOwner, 'cold message observation requires a native launch owner').toBeTruthy();
    await this.saveTrace('before-cold-message-trace');
    for (const page of this.context.pages()) if (page !== producerPage) await page.close();
    const before = await this.nativeOwner.diagnostics();
    const target = before.targets.find(target => target.type === 'page' && target.url === producerPage.url());
    expect(target, 'original content producer target').toBeTruthy();
    const producer = { id: target.id, url: target.url };
    const workerUrl = this.worker.url();
    const probe = await this.worker.evaluate(async token => {
      globalThis.__bdIdleLifetime = token;
      await chrome.storage.session.set({ __bdIdleLifetime: token });
      const alarms = await chrome.alarms.getAll();
      return { token, lastApiAt: Date.now(), alarms };
    }, token);
    const earliestAlarm = Math.min(...probe.alarms.map(alarm => alarm.scheduledTime));
    const evidence = { pid: before.pid, profile: this.profile, workerUrl, producer, probe, earliestAlarm,
      activityMarker: null, samples: [] };
    try {
      // Use the existing native session write as the history boundary, rather
      // than Node receipt time: buffered warm alarm records must stay warm.
      // This polls stderr only and adds no extension API or readiness message.
      await expect.poll(() => {
        const log = this.nativeOwner.activity.snapshot(this.id);
        expect(log.errors).toEqual([]);
        const fence = log.events.find(event => {
          const write = nativeStorageWrite(event);
          return write?.area === 'session' && write.values.__bdIdleLifetime === probe.token;
        });
        evidence.activityMarker = fence?.sequence ?? null;
        return evidence.activityMarker;
      }, { timeout: 5000, message: 'native activity log observed the cold session fence before detach' }).not.toBeNull();
      await this.nativeBrowser.close();
      this.context = this.nativeBrowser = this.worker = null; this.options = [];
      evidence.detachedAt = Date.now();
      evidence.cycle = await observeColdWorker(this.nativeOwner.endpoint, workerUrl, { producer,
        lastApiAt: probe.lastApiAt, earliestAlarm, onSample: sample => evidence.samples.push(sample) });
      // Recheck absence immediately before the PAGE-ONLY CDP connection. No
      // browser/worker transport is reattached until all first replies arrive.
      expect((await targetsAt(this.nativeOwner.endpoint)).some(target => target.type === 'service_worker' && target.url === workerUrl)).toBe(false);
      const expression = `(${triggerColdMessages.toString()})(${JSON.stringify(token)})`;
      evidence.firstReplies = await evaluateColdProducer(this.nativeOwner.endpoint, producer, expression);
      const afterTargets = await targetsAt(this.nativeOwner.endpoint);
      expect(afterTargets.filter(target => target.type === 'service_worker' && target.url === workerUrl)).toHaveLength(1);
      evidence.afterRepliesTargets = afterTargets;
      evidence.after = await this.nativeOwner.diagnostics();
      expect(evidence.after.pid).toBe(before.pid);
      expect(evidence.after.exitCode).toBeNull(); expect(evidence.after.signalCode).toBeNull();
      expect(evidence.after.webSocketDebuggerUrl).toBe(before.webSocketDebuggerUrl);
      this.nativeBrowser = await chromium.connectOverCDP(this.nativeOwner.webSocketDebuggerUrl, { noDefaults: true, isLocal: true });
      [this.context] = this.nativeBrowser.contexts();
      await this.configureContext();
      const { worker, identity } = await extensionWorker(this.context, this.manifest);
      expect(identity.id).toBe(this.id); this.worker = worker;
      evidence.restoredIdentity = await worker.evaluate(async () => ({
        global: globalThis.__bdIdleLifetime ?? null,
        session: (await chrome.storage.session.get('__bdIdleLifetime')).__bdIdleLifetime ?? null }));
      expect(evidence.restoredIdentity).toEqual({ global: null, session: token });
      return evidence;
    } catch (error) {
      evidence.error = error.stack || String(error);
      evidence.after ??= await this.nativeOwner.diagnostics();
      throw error;
    } finally {
      await this.testInfo.attach('native-cold-message', { contentType: 'application/json', body: JSON.stringify(evidence) });
    }
  }

  async seed({ pro = true, legacy = false, rules = [], usage = {}, active = 'general', pending = [], rawUsage = null, retainedKey = false, focus = null, showNotifications } = {}) {
    await this.worker.evaluate(async input => {
      const now = new Date();
      const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      await chrome.storage.sync.set({
        credentials: { isPro: input.pro, licenseKey: (input.pro || input.retainedKey) ? input.key : null, expiryDate: null,
          installationDate: input.legacy ? '2024-01-01T00:00:00.000Z' : '2026-08-01T00:00:00.000Z', isLegacyUser: input.legacy },
        settings: { mode: 'normal', enablePassword: false, debugMode: false, focusSessionSound: false,
          ...(typeof input.showNotifications === 'boolean' ? { showNotifications: input.showNotifications } : {}) }
      });
      await chrome.storage.local.set({
        is_migrated_to_local: true, rules: input.rules, ruleLists: input.lists, activeRuleListId: input.active,
        pendingDailyUsageRemaps: input.pending,
        dailyRuleUsage: input.rawUsage ? { ...input.rawUsage, date } : { version: 2, date, usageSeconds: input.usage, lastSample: null },
        focusSession: input.focus || { focusActive: false, focusEndTime: 0, isHardcore: false, focusMode: 'blacklist' },
        telemetryConsent: { version: 1, enabled: false, decidedAt: now.getTime() }, lastCheck: now.getTime()
      });
    }, { pro, legacy, rules, usage, active, pending, rawUsage, retainedKey, focus, showNotifications, key: TEST_KEY, lists: LISTS });
  }

  async createScenarioPage() {
    return this.readerTabBank ? this.readerTabBank.take() : this.context.newPage();
  }

  assertReaderTabsConsumed() { this.readerTabBank?.assertConsumed(); }

  async openOptions() {
    const page = await this.createScenarioPage();
    page.on('pageerror', error => this.pageErrors.push(error.message));
    page.on('dialog', dialog => dialog.type() === 'prompt' ? dialog.dismiss() : dialog.accept());
    await page.goto(`chrome-extension://${this.id}/options/options.html`);
    await expect(page.locator('#ext-version')).toContainText(this.manifest.version);
    await expect(page.locator('#add-rule')).toBeVisible();
    const { credentials } = await this.state();
    const paid = credentials.isPro || Date.parse(credentials.installationDate) < Date.parse('2026-01-01T00:00:00Z');
    if (paid) await expect(page.locator('#add-whitelist-rule')).toBeEnabled();
    else await expect(page.locator('#add-whitelist-rule')).toBeDisabled();
    if (paid) await expect(page.locator('#rule-lists-container .rule-list-card.active-profile')).toBeVisible();
    this.options.push(page);
    return page;
  }

  async state(extraLocalKeys = []) {
    return this.worker.evaluate(async extraLocalKeys => {
      const local = await chrome.storage.local.get(['rules', 'ruleLists', 'activeRuleListId', 'dailyRuleUsage', 'pendingDailyUsageRemaps', 'focusSession', 'rulesGeneration', 'ruleRevisions', 'ruleListRevisions', ...extraLocalKeys]);
      const { credentials, settings } = await chrome.storage.sync.get(['credentials', 'settings']);
      return { ...local, credentials, settings, dnr: await chrome.declarativeNetRequest.getDynamicRules() };
    }, extraLocalKeys);
  }

  async writeLocal(values) { await this.worker.evaluate(values => chrome.storage.local.set(values), values); }

  get popupUrl() { return `chrome-extension://${this.id}/index.html`; }

  async newPage(url = 'about:blank') {
    const page = await this.createScenarioPage();
    page.on('pageerror', error => this.pageErrors.push(error.message));
    await page.goto(url);
    return page;
  }

  async openPopup() { return this.newPage(this.popupUrl); }

  async deleteRule(page, id) {
    await page.locator(`tr[data-rule-id="${id}"] .delete-btn`).click();
  }

  async importBackup(page, backup, { filename: name = 'reader-backup.json', reuse = false } = {}) {
    const filename = path.join(this.profile, name);
    if (!reuse) await writeFile(filename, JSON.stringify(backup));
    // Uploading a file does not activate a background tab. Model the user's
    // foreground import request before the production prompt ownership checks.
    await page.bringToFront();
    await page.locator('#importFileInput').setInputFiles(filename);
  }

  async reconcile(page) {
    const state = await this.state();
    const response = await send(page, 'rules:activateList', {
      listId: state.activeRuleListId, expectedGeneration: state.rulesGeneration ?? null,
      expectedListRevision: state.ruleListRevisions?.[state.activeRuleListId] ?? null
    });
    expect(response.success, JSON.stringify(response)).toBe(true);
  }

  holdVerification() {
    const ready = new Promise(resolve => { this.verificationReady = resolve; });
    const held = new Promise(resolve => { this.releaseVerification = resolve; });
    this.verificationHandler = async () => {
      this.verificationReady();
      await held;
      return { status: 200, body: { isPro: true } };
    };
    return ready;
  }

  async assertBlocked(url, reason = null) {
    const page = await this.createScenarioPage();
    await page.goto(url);
    await expect(page).toHaveURL(new RegExp(`^chrome-extension://${this.id}/blocked\\.html`));
    if (reason) expect(new URL(page.url()).searchParams.get('reason')).toBe(reason);
    return page;
  }

  async saveTrace(label) {
    if (!this.traceStarted) return;
    const filename = this.testInfo.outputPath(`${label}.zip`);
    await this.context.tracing.stop({ path: filename });
    this.traceStarted = false;
    await this.testInfo.attach(label, { path: filename, contentType: 'application/zip' });
  }

  async backgroundClock() {
    return this.worker.evaluate(() => {
      const now = Date.now(); const local = new Date(now);
      return { now, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        offset: local.getTimezoneOffset(), date: `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`,
        nativeDate: Date.toString().includes('[native code]') && Date.now.toString().includes('[native code]') };
    });
  }

  async prepareInterruptionBaseline() {
    if (!this.nativeOwner || !this.startupInstallation || !this.installed) {
      throw new Error('Interruption baseline requires a permanently installed owned native profile');
    }
    const extensionId = this.id;
    const owner = this.nativeOwner;
    const before = await owner.diagnostics();
    await this.saveTrace('before-interruption-installation-baseline');
    const command = await this.nativeBrowser.newBrowserCDPSession();
    await command.send('Browser.close');
    const exit = await owner.waitForExit();
    expect(exit.exitCode, 'installation baseline exits cleanly before mutation seeding').toBe(0);
    expect(exit.signalCode, 'installation baseline is not SIGTERM or SIGKILL').toBe(null);
    this.context = this.nativeBrowser = this.nativeOwner = this.worker = null;
    this.options = []; this.traceStarted = false;
    // The installed flag stays true: launch must discover the saved native
    // installation without reinstalling, seeding, or repairing extension state.
    await this.launch();
    const after = await this.nativeOwner.diagnostics();
    expect(after.pid).not.toBe(before.pid);
    expect(this.id, 'same persistent extension after a clean installation baseline').toBe(extensionId);
    const startup = await waitForPreseedStartup(this.worker, exit.observedAt);
    this.interruptionBaseline = { method: 'clean Browser.close before mutation seeding',
      extensionId, profile: this.profile, beforePid: before.pid, afterPid: after.pid, exit, startup };
    return this.interruptionBaseline;
  }

  async interruptAndRestart() {
    if (!this.nativeOwner || !this.startupInstallation || !this.installed) {
      throw new Error('Process interruption requires this fixture\'s permanently installed native profile');
    }
    if (!this.interruptionBaseline || this.interruptionBaseline.extensionId !== this.id ||
        this.interruptionBaseline.profile !== this.profile) {
      throw new Error('Process interruption requires a verified clean installation baseline');
    }
    const owner = this.nativeOwner;
    const before = await owner.diagnostics();
    await this.saveTrace('before-native-process-interruption');
    const evidence = await interruptProfileBrowser({ pid: before.pid, profile: this.profile });
    const exit = await owner.waitForExit();
    expect(exit.signalCode, 'owned browser was killed rather than closed normally').toBe('SIGKILL');
    this.interruptionEvidence = { ...evidence, beforePid: before.pid, exit };
    this.context = this.nativeBrowser = this.nativeOwner = this.worker = null;
    this.options = []; this.traceStarted = false;
    await this.launch();
    const after = await this.nativeOwner.diagnostics();
    expect(after.pid).not.toBe(before.pid);
    this.interruptionEvidence.afterPid = after.pid;
    return this.interruptionEvidence;
  }

  async restart({ timezone = this.timezone } = {}) {
    await this.saveTrace('before-restart-trace');
    await this.closeBrowser();
    this.context = this.nativeBrowser = this.nativeOwner = null;
    this.options = [];
    await this.launch({ timezone });
  }

  async restartSession({ closedMs = 8000 } = {}) {
    expect(this.nativeOwner, 'session restoration requires a native launch owner').toBeTruthy();
    const before = await this.nativeOwner.diagnostics();
    this.sessionRestartCount = (this.sessionRestartCount || 0) + 1;
    await this.saveTrace(`before-session-restart-${this.sessionRestartCount}-trace`);
    const command = await this.nativeBrowser.newBrowserCDPSession();
    // Closing a persistent context first destroys its tab session. Ask Chrome
    // to quit normally, then prove the owned process exited without a signal.
    await command.send('Browser.close');
    const exit = await this.nativeOwner.waitForExit();
    expect(exit.exitCode).toBe(0); expect(exit.signalCode).toBeNull();
    this.context = this.nativeBrowser = this.nativeOwner = this.worker = null;
    this.options = [];
    await new Promise(resolve => setTimeout(resolve, closedMs));
    const launchedAt = Date.now();
    await this.launch({ restoreSession: true });
    const after = await this.nativeOwner.diagnostics();
    expect(after.pid).not.toBe(before.pid);
    return { profile: this.profile, before, exit, launchedAt, after };
  }

  async closeBrowser() {
    // Stop every launch owner, including setup failures and native restarts.
    // The fixture owns the same isolated profile until final cleanup.
    this.browserCleanupComplete = false;
    if (this.nativeOwner) {
      const failures = await closeNativeResources(this);
      for (const failure of failures) this.testInfo.annotations.push({ type:'diagnostic',
        description:`${failure.label}: ${failure.error}; owned browser cleanup completed` });
    } else {
      await this.context?.close();
      await this.nativeBrowser?.close();
    }
    this.browserCleanupComplete = true;
  }

  async close() {
    this.releaseVerification?.();
    const diagnosticErrors = [];
    const diagnosticDeadline = Date.now() + 5000;
    const capture = async (label, action) => {
      try {
        const remaining = diagnosticDeadline - Date.now();
        if (remaining <= 0) throw new Error('Diagnostic capture budget exhausted');
        await cleanupDeadline(action, label, Math.min(3000, remaining));
      } catch (error) { diagnosticErrors.push({ label, error: error.stack || String(error) }); }
    };
    // This hook also runs when the scenario is suspended at a Playwright call
    // and its own finally has not run. Stop the local workload before captures.
    if (this.stopStartupPressure) {
      await capture('stop startup workload', this.stopStartupPressure);
    }
    if (this.startupReport && !this.startupReportAttached) await capture('startup-stage', async () =>
      this.testInfo.attach('cold-startup-popup-measurement', { body:JSON.stringify({ ...this.startupReport,
        pressure:this.startupFixture.events, pressureProducers:this.startupFixture.producers },null,2),
      contentType:'application/json' }));
    if (this.context) {
      try {
        const failed = this.testInfo.status !== this.testInfo.expectedStatus;
        if (this.nativeOwner && (failed || this.nativeOwner.activity)) {
          await capture('native-owner-final', async () => this.testInfo.attach('native-owner-final', {
            // Preserve raw stderr even when an observer recognizes no records.
            body: JSON.stringify(await this.nativeOwner.diagnostics(), null, 2), contentType: 'application/json'
          }));
        }
        if (failed) {
          if (this.worker) await capture('native-i18n-worker', async () => this.testInfo.attach('native-i18n-worker', {
            body: JSON.stringify(await this.worker.evaluate(readNativeI18n), null, 2), contentType: 'application/json'
          }));
          if (this.testInfo.tags.includes('@native-no-activation')) {
            await capture('native-audio-output', async () => this.testInfo.attach('native-audio-output', {
              body: JSON.stringify(await readNativeAudioOutput(), null, 2), contentType: 'application/json'
            }));
          }
          await capture('native-i18n-final', async () => {
            const pages = [];
            for (const page of this.context.pages()) {
              if (page.isClosed() || !page.url().startsWith(`chrome-extension://${this.id}/`)) continue;
              pages.push(await page.evaluate(async () => {
                const manifest = chrome.runtime.getManifest();
                // Observe the native API before fetching catalog bytes. Do not
                // replace getMessage, reload the document or rerender the UI.
                const messages = { header: chrome.i18n.getMessage('header'),
                  deletebtn: chrome.i18n.getMessage('deletebtn'),
                  daily_limit_usage: chrome.i18n.getMessage('daily_limit_usage', ['7', '10']) };
                // Chromium's disk loader retains @@extension_id even if the
                // catalog fails; a wholly empty IPC/cache loses that too.
                const predefinedMessages = Object.fromEntries(['@@extension_id', '@@ui_locale', '@@bidi_dir']
                  .map(key => [key, chrome.i18n.getMessage(key)]));
                const response = await fetch(chrome.runtime.getURL(`_locales/${manifest.default_locale}/messages.json`));
                const catalog = response.ok ? await response.json() : null;
                return { url: location.href, id: chrome.runtime.id, defaultLocale: manifest.default_locale,
                  uiLanguage: chrome.i18n.getUILanguage(), messages, predefinedMessages, catalogStatus: response.status,
                  defaultCatalog: Object.fromEntries(Object.keys(messages).map(key => [key, catalog?.[key] ?? null])),
                  usageRows: [...document.querySelectorAll('.rule-daily-limit-popup')].map(row => row.textContent) };
              }));
            }
            await this.testInfo.attach('native-i18n-final', { body: JSON.stringify(pages, null, 2), contentType: 'application/json' });
          });
        }
        if (this.worker) await capture('final-extension-state', async () => this.testInfo.attach('final-extension-state', {
          body: JSON.stringify(await this.state(), null, 2), contentType: 'application/json'
        }));
        for (let index = 0; index < this.options.length; index++) {
          const page = this.options[index];
          if (!page.isClosed()) await capture(`options-${index + 1}`, async () => {
            // Foreground each page only after the scenario has finished. A
            // background full-page capture can fail in headed Chromium.
            await page.bringToFront();
            await this.testInfo.attach(`options-${index + 1}`, {
              body: await page.screenshot({ fullPage: true }), contentType: 'image/png'
            });
          });
        }
        // A screenshot failure must not prevent trace capture or replace the
        // scenario's actual result. Preserve diagnostic failures separately.
        await capture('browser-trace', () => this.saveTrace('browser-trace'));
        if (diagnosticErrors.length) {
          this.testInfo.annotations.push({ type: 'diagnostic', description: 'One or more teardown captures failed; see diagnostic-errors.' });
          await this.testInfo.attach('diagnostic-errors', {
            body: JSON.stringify(diagnosticErrors, null, 2), contentType: 'application/json'
          });
        }
      } finally { await this.closeBrowser(); }
    } else {
      if (diagnosticErrors.length) this.testInfo.annotations.push({ type:'diagnostic',
        description:JSON.stringify(diagnosticErrors) });
      await this.closeBrowser();
    }
  }
}

export const test = base.extend({
  initialTimezone: [undefined, { option: true }],
  dnrPeerResources: async ({}, use, testInfo) => {
    if (!testInfo.tags.includes('@native-dnr-peers')) return use(null);
    const resources = await createPeerResources(extensionPath);
    try { await use(resources); } finally { await resources.close(); }
  },
  dnrPriorityResources: async ({}, use, testInfo) => {
    const mainFrame = testInfo.tags.includes('@native-dnr-main-frame');
    const allowAll = testInfo.tags.includes('@native-dnr-allow-all');
    const headers = testInfo.tags.includes('@native-dnr-headers');
    const response = testInfo.tags.includes('@native-dnr-response');
    if (!response && !headers && !mainFrame && !allowAll && !testInfo.tags.includes('@native-dnr-priorities')) return use(null);
    const resources = await (response ? createResponseResources : headers ? createHeaderResources : allowAll ? createAllowAllResources : mainFrame ? createMainFramePriorityResources : createDnrPriorityResources)(extensionPath);
    try { await use(resources); } finally { await resources.close(); }
  },
  navigationTraceResources: async ({}, use, testInfo) => {
    if (!testInfo.tags.includes('@native-navigation-trace')) return use(null);
    const resources = await createNavigationTraceResources(extensionPath);
    try { await use(resources); } finally { await resources.close(); }
  },
  frameRequestResources: async ({}, use, testInfo) => {
    if (!testInfo.tags.includes('@native-frame-requests')) return use(null);
    const options = testInfo.tags.includes('@native-frame-processes') ?
      { hosts: { main: '127.0.0.1', middle: '127.0.0.2', leaf: '127.0.0.3' } } : undefined;
    const resources = await createFrameRequestResources(extensionPath, options);
    try { await use(resources); } finally { await resources.close(); }
  },
  nativePrefetchServer: async ({}, use, testInfo) => {
    if (!testInfo.tags.includes('@native-prefetch')) return use(null);
    const fixture = await startNoVarySearchFixture();
    try { await use(fixture); } finally { await fixture.close(); }
  },
  nativeRedirectCacheFixture: async ({}, use, testInfo) => {
    if (!testInfo.tags.includes('@native-http-cache')) return use(null);
    const { startNativeRedirectCacheFixture } = await import('./native-redirect-cache-fixture.mjs');
    const fixture = await startNativeRedirectCacheFixture();
    try { await use(fixture); } finally { await fixture.close(); }
  },
  startupGateRuntime: async ({}, use, testInfo) => {
    if (!testInfo.tags.includes('@native-startup-gate')) return use(null);
    const runtime = await createStartupGateRuntime(extensionPath);
    try { await use(runtime); } finally { await runtime.close(); }
  },
  navigationCompletionRuntime: async ({}, use, testInfo) => {
    if (!testInfo.tags.includes('@native-completion-gate')) return use(null);
    const runtime = await createNavigationCompletionRuntime(extensionPath);
    try { await use(runtime); } finally { await runtime.close(); }
  },
  navigationCompletionFixture: async ({}, use, testInfo) => {
    if (!testInfo.tags.includes('@native-completion-https')) return use(null);
    const { startNavigationCompletionFixture } = await import('./navigation-completion-fixture.mjs');
    const fixture = await startNavigationCompletionFixture({ protocol: 'https:' });
    try { await use(fixture); } finally { await fixture.close(); }
  },
  extension: async ({ initialTimezone, nativePrefetchServer, nativeRedirectCacheFixture, startupGateRuntime, navigationCompletionRuntime, navigationCompletionFixture, frameRequestResources, navigationTraceResources, dnrPriorityResources, dnrPeerResources }, use, testInfo) => {
    const source = dnrPriorityResources?.runtime.directory || navigationTraceResources?.runtime.directory || frameRequestResources?.runtime.directory || navigationCompletionRuntime?.directory || startupGateRuntime?.directory || extensionPath;
    const manifest = JSON.parse(await readFile(path.join(source, 'manifest.json'), 'utf8'));
    expect(manifest.version, 'The test target version must match BD_EXPECTED_VERSION').toBe(expectedVersion);
    expect(manifest.background.service_worker).toBe('scripts/service_worker.js');
    const profile = await mkdtemp(path.join(tmpdir(), 'bd-e2e-'));
    const harness = new ExtensionHarness(profile, testInfo, manifest, source);
    harness.startupGateRuntime = startupGateRuntime;
    harness.navigationCompletionRuntime = navigationCompletionRuntime;
    harness.navigationCompletionFixture = navigationCompletionFixture;
    harness.prefetchFixture = nativePrefetchServer;
    harness.nativeRedirectCacheFixture = nativeRedirectCacheFixture;
    harness.frameRequestRuntime = frameRequestResources?.runtime;
    harness.frameRequestFixture = frameRequestResources?.server;
    harness.navigationTraceRuntime = navigationTraceResources?.runtime;
    harness.navigationTraceFixture = navigationTraceResources?.server;
    harness.dnrPriorityRuntime = dnrPriorityResources?.runtime;
    harness.dnrPriorityFixture = dnrPriorityResources?.server;
    harness.dnrPeerResources = dnrPeerResources;
    harness.navigationFixture = dnrPeerResources || dnrPriorityResources?.server || navigationTraceResources?.server || frameRequestResources?.server;
    try {
      try { await harness.launch({ timezone: initialTimezone }); }
      catch (error) {
        testInfo.annotations.push({ type: 'environment', description: 'Browser launch failed before the scenario body started.' });
        throw error;
      }
      await harness.seed();
      await use(harness);
      expect(harness.pageErrors, 'Unexpected Options page errors').toEqual([]);
    } finally {
      try { await harness.close(); }
      finally {
        // Keep an isolated profile for diagnosis if owned-process cleanup fails.
        if (harness.browserCleanupComplete) await rm(profile, { recursive: true, force: true });
      }
    }
  }
});
export { expect };

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { test } from 'playwright/test';
import { ExtensionHarness } from './fixtures.mjs';
import { installFreshInstallPopupProbe, readFreshInstallPopupProbe } from './fresh-install-popup-probe.mjs';
import { startNativeWindowManager } from './native-window-manager.mjs';
import { startNavigationHttpFixture } from './navigation-http-fixture.mjs';
import { openToolbarPopup, until } from './popup-probes.mjs';
import { createStartupGateRuntime, FRESH_INSTALL_POPUP_HOST } from './startup-gate-runtime.mjs';

const execute = promisify(execFile);
const draft = '.rule[data-rule-id="null"]';
const addButton = '#add-rule';
const input = draft + ' input:first-child';
const saveButton = draft + ' .save-btn';

async function sendNativeInput(browserPid, ...args) {
  const options = { timeout: 3000 };
  const active = (await execute('xdotool', ['getactivewindow'], options)).stdout.trim();
  const owner = (await execute('xprop', ['-id', active, '_NET_WM_PID'], options)).stdout;
  assert.match(owner, new RegExp(`= ${browserPid}\\s*$`), 'Input targets the owned Chrome window');
  await execute('xdotool', args, options);
}

async function focusControl(popup, selector) {
  const focused = await popup.evaluate((view, selector) => {
    const control = view.document.querySelector(selector);
    control?.focus();
    return Boolean(control && view.document.activeElement === control);
  }, selector);
  assert.equal(focused, true, `Native Popup focus on ${selector}`);
}

async function saveDuringInstall(context, { id, browserPid }, channelName, evidence) {
  const baseUrl = `chrome-extension://${id}`;
  const host = await context.newPage();
  // Keep the real pointer action bounded while the worker holds its first read.
  host.setDefaultTimeout(5000);
  const hostUrl = `${baseUrl}/${FRESH_INSTALL_POPUP_HOST}`;
  const read = release => host.evaluate(readFreshInstallPopupProbe, { channelName, release });
  const assertOptionsPending = () => {
    assert.ok(!context.pages().some(page => page.url() === baseUrl + '/options/options.html'),
      'Native install Options is still pending');
  };

  try {
    await host.goto(hostUrl);
    evidence.host = await host.evaluate(() => ({ url: location.href, contentType: document.contentType }));
    assert.deepEqual(evidence.host, { url: hostUrl, contentType: 'text/html' });
    evidence.held = await until(() => read(false), state => Boolean(state?.read && state.installs.length),
      'Fresh install reached the held native rules read');
    assert.deepEqual(evidence.held.installs.map(event => event.reason), ['install']);
    assert.equal(evidence.held.releasedAt, null);
    assert.equal(evidence.held.read.migrated, false);
    assert.equal(evidence.held.read.rules, 0);
    assertOptionsPending();

    const popup = await openToolbarPopup(host);
    evidence.popup = await popup.evaluate((view, { addButton, saveButton }) => {
      view.__bdFirstPopupClicks = [];
      view.document.addEventListener('click', event => {
        const control = event.target.closest(addButton) ? 'add' : event.target.closest(saveButton) ? 'save' : null;
        if (control) view.__bdFirstPopupClicks.push({ control, trusted: event.isTrusted, at: Date.now() });
      }, { capture: true });
      return { url: view.location.href, surface: view.document.body.dataset.popupSurface,
        rows: view.document.querySelectorAll('.rule[data-rule-id]').length, at: Date.now() };
    }, { addButton, saveButton });
    assert.equal(evidence.popup.url, baseUrl + '/index.html');
    assert.equal(evidence.popup.surface, 'toolbar');
    assert.equal(evidence.popup.rows, 0);

    await focusControl(popup, addButton);
    await sendNativeInput(browserPid, 'key', '--clearmodifiers', 'Return');
    await until(() => popup.evaluate((view, selector) => view.document.activeElement?.matches(selector), input),
      Boolean, 'First draft obtains native input focus');
    await sendNativeInput(browserPid, 'type', '--clearmodifiers', '--delay', '0', evidence.blockURL);
    await until(() => popup.evaluate((view, selector) => view.document.querySelector(selector)?.value, input),
      value => value === evidence.blockURL, 'First draft receives the address');
    await focusControl(popup, saveButton);
    await sendNativeInput(browserPid, 'key', '--clearmodifiers', 'Return');
    evidence.clicks = await until(() => popup.evaluate(view => view.__bdFirstPopupClicks),
      clicks => clicks.length >= 2, 'The Popup received both native clicks');
    assert.deepEqual(evidence.clicks.map(({ control, trusted }) => ({ control, trusted })),
      [{ control: 'add', trusted: true }, { control: 'save', trusted: true }]);

    evidence.queued = await until(() => read(false), state => Boolean(state?.adds.length),
      'The worker receives the first Save while the native read is held');
    assert.equal(evidence.queued.adds.length, 1);
    assert.equal(evidence.queued.adds[0].url, evidence.blockURL);
    assert.equal(evidence.queued.adds[0].senderUrl, evidence.popup.url);
    assert.equal(evidence.queued.releasedAt, null);
    assert.deepEqual(evidence.queued.replies, [], 'Save remains pending until the rules read is released');
    evidence.pendingStorage = await host.evaluate(async () => {
      const { rules, is_migrated_to_local } = await chrome.storage.local.get(['rules', 'is_migrated_to_local']);
      return { rules: rules ?? [], migrated: is_migrated_to_local === true };
    });
    assert.deepEqual(evidence.pendingStorage, { rules: [], migrated: false });
    assertOptionsPending();

    evidence.release = await read(true);
    assert.ok(evidence.release?.releasedAt >= evidence.queued.adds[0].at, 'Release follows the first Save');
    evidence.settled = await until(() => read(false), state => Boolean(state?.replies.length),
      'The worker responds after the native read resumes');
    assert.equal(evidence.settled.adds.length, 1);
    assert.deepEqual(evidence.settled.replies.map(({ request, success }) => ({ request, success })),
      [{ request: 1, success: true }]);
  } finally {
    if (!evidence.release?.releasedAt) {
      try { await read(true); }
      catch (error) { evidence.releaseCleanupError = String(error); }
    }
  }
}

test('133 Fresh install: first native toolbar Popup save survives initialization and blocks the first navigation',
  { tag: '@native-visibility' }, async ({}, info) => {
    assert.equal(process.platform, 'linux', 'This scenario uses the native Linux directory chooser and XTEST');
    assert.equal(info.project.use.headless, false, 'The proof needs a headed Chrome window');
    const source = path.resolve(process.env.BD_EXTENSION_PATH || fileURLToPath(new URL('..', import.meta.url)));
    const manifest = JSON.parse(await readFile(path.join(source, 'manifest.json'), 'utf8'));
    const channelName = `bd-fresh-install-popup-${randomUUID()}`;
    const runtime = await createStartupGateRuntime(source, installFreshInstallPopupProbe, channelName, { includePopupHost: true });
    let harness, desktop, server;
    const evidence = { provenance: runtime.provenance };
    try {
      const profile = await mkdtemp(path.join(tmpdir(), 'bd-chrome-fresh-install-'));
      harness = new ExtensionHarness(profile, info, manifest, runtime.directory);
      desktop = await startNativeWindowManager(info.outputPath('desktop'));
      evidence.desktop = desktop.evidence;
      server = await startNavigationHttpFixture();
      harness.navigationFixture = server;
      const basePath = '/h03/fresh-install';
      Object.assign(evidence, { blockURL: new URL(server.origin).host + basePath,
        beforeUrl: server.origin + basePath + '?before', target: server.origin + basePath + '?after',
        controlUrl: server.origin + '/h03/allowed', requests: server.requests });
      const hits = url => server.requests.filter(request => request.url === url);
      harness.beforePersistentInstall = async browser => {
        evidence.browser = browser.version();
        const page = await browser.contexts()[0].newPage();
        const response = await page.goto(evidence.beforeUrl);
        assert.equal(response.status(), 200);
        assert.equal(page.url(), evidence.beforeUrl);
        assert.deepEqual(hits(evidence.beforeUrl).map(request => request.status), [200]);
      };
      await harness.launch({ afterPersistentInstall: (context, installation) =>
        saveDuringInstall(context, installation, channelName, evidence) });
      const { rules, dnr, is_migrated_to_local: migrated } = await harness.state(['is_migrated_to_local']);
      evidence.completed = { rules, dnr, migrated };
      assert.equal(migrated, true);
      assert.equal(rules.length, 1, 'Installation retains exactly one user-created rule');
      const [rule] = rules;
      assert.equal(rule.blockURL, evidence.blockURL);
      assert.deepEqual(rule.assignments.map(({ listId, blockingMode, disabledByUser }) =>
        ({ listId, blockingMode, disabledByUser })), [{ listId: 'general', blockingMode: 'always', disabledByUser: false }]);
      assert.deepEqual(dnr.map(nativeRule => nativeRule.id), [rule.id], 'One corresponding dynamic rule');
      assert.equal(dnr[0].action.type, 'redirect');
      assert.equal(dnr[0].condition.urlFilter, `||${evidence.blockURL}`);

      const blocked = await harness.assertBlocked(evidence.target, 'always');
      evidence.blockedUrl = blocked.url();
      assert.equal(evidence.blockedUrl, dnr[0].action.redirect.url);
      assert.equal(hits(evidence.target).length, 0, 'First post-install navigation is redirected before HTTP');
      const control = await harness.newPage(evidence.controlUrl);
      assert.equal(control.url(), evidence.controlUrl);
      assert.deepEqual(hits(evidence.controlUrl).map(request => request.status), [200]);
      assert.deepEqual(harness.pageErrors, []);
    } finally {
      try {
        await info.attach('fresh-install-popup', { contentType: 'application/json', body: JSON.stringify(evidence, null, 2) });
      } finally {
        try { await harness?.close(); }
        finally {
          try { await desktop?.close(); }
          finally { try { await server?.close(); } finally { await runtime.close(); } }
        }
      }
    }
  });

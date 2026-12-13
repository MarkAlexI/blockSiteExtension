import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test, expect, assignment } from './fixtures.mjs';
import { startNativeWindowManager } from './native-window-manager.mjs';
import { createStartupFixture } from './startup-restore.mjs';
import { readFocusRestartSnapshot, requireFocusRestartState, requireFocusRestartCycle,
  requireFocusRestartCompletion, requireFocusRestartActivity, focusRestartDeliveries,
  requireFocusOfflineRecovery, requireFocusOfflineActivity } from './focus-restart-evidence.mjs';

// Two real minutes, two existing 8-second closed intervals and native setup.
// Only this new scenario uses this budget; the global 120s and retries stay put.
test.setTimeout(210_000);
let desktop;
test.beforeAll(async ({}, info) => { desktop = await startNativeWindowManager(info.outputPath('desktop')); });
test.afterAll(async () => { await desktop?.close(); });

test('Manual Hardcore Focus survives two full Chrome process restarts and completes once at its original native deadline',
  { tag: ['@native-visibility', '@native-startup-restore', '@native-activity-log'] }, async ({ extension: e }, info) => {
    assert.equal(info.project.use.headless, false);
    const server = await createStartupFixture(); e.startupFixture = server;
    const { urls } = server, token = randomUUID();
    const evidence = { schemaVersion: 1, scenario: '134', token, profile: e.profile, urls,
      scope: 'headed persistent Chromium process restart; read-only MV3 observation before extension UI; native ActivityLog delivery' };
    let native = await e.nativeOwner.diagnostics();
    const read = async () => ({ ...await e.worker.evaluate(readFocusRestartSnapshot),
      processId: native.pid, profile: e.profile,
      extensionPages: e.context.pages().filter(page => page.url().startsWith(`chrome-extension://${e.id}/`)).map(page => page.url()) });
    const activity = () => e.nativeOwner.activity.snapshot(e.id);
    const hits = url => server.requests.filter(request => request.host === new URL(url).hostname &&
      request.path === new URL(url).pathname).length;
    const wait = async (readValue, accept, message, timeout = 15_000) => {
      let value;
      await expect.poll(async () => {
        value = await readValue();
        evidence.lastObservation = { phase: message, value };
        try { accept(value); return true; }
        catch (error) { evidence.lastPendingAssertion = String(error); return false; }
      }, { message, timeout, intervals: [250] }).toBe(true);
      return value;
    };
    const keepControl = async () => {
      const control = e.context.pages().find(page => page.url() === urls.control);
      assert.ok(control, 'the original ordinary control tab remains available');
      await control.bringToFront();
      for (const page of e.context.pages()) if (page !== control) await page.close();
    };
    try {
      assert.ok(e.nativeOwner.activity, 'the owned Chromium native ActivityLog is required');
      const rule = (id, blockURL, assignments) => ({ id, blockURL, redirectURL: '', category: 'social', isWhitelist: false, assignments });
      await e.seed({ rules: [
        rule(21, 'unused-restart-budget.bd-e2e.test', [assignment(), assignment('list-1')]),
        rule(22, new URL(urls.active).hostname, [{ ...assignment('list-1'), blockingMode: 'always', dailyLimit: null }]),
        rule(23, new URL(urls.background).hostname, [{ ...assignment(), blockingMode: 'always', dailyLimit: null }])
      ], rawUsage: { version: 2, usageSeconds: { '21:general': 123, '21:list-1': 43 },
        usageRemaindersMs: { '21:general': 417, '21:list-1': 991 }, lastSample: null } });
      const options = await e.openOptions(); await e.reconcile(options); // Setup, before either restart.
      await expect.poll(async () => (await e.state()).dnr.map(rule => rule.id)).toEqual([23]);
      const inactiveUsage = (await e.state()).dailyRuleUsage;
      const allowed = await e.newPage(urls.active);
      assert.equal(allowed.url(), urls.active); assert.equal(hits(urls.active), 1, 'positive native HTTP control');
      const popup = await e.openPopup();
      await popup.locator('#focus-duration').fill('2');
      await popup.locator('#focus-hardcore-mode').check();
      await popup.locator('#start-focus-btn').click();
      await expect(popup.locator('#focus-active-view')).toBeVisible();
      await expect.poll(async () => (await e.state()).dnr.map(rule => rule.id).sort((a, b) => a - b)).toEqual([21, 22, 23]);
      const control = await e.newPage(urls.control); await control.bringToFront();
      await keepControl();
      await e.worker.evaluate(async token => {
        globalThis.__bdFocusRestartGlobal = token;
        await chrome.storage.local.set({ __bdFocusRestartMarker: token });
        await chrome.storage.session.set({ __bdFocusRestartSession: token });
      }, token);
      evidence.before = await read();
      requireFocusRestartState(evidence.before, evidence.before, { active: true });
      assert.deepEqual(evidence.before.dailyRuleUsage, inactiveUsage);
      assert.deepEqual(evidence.before.session, { __bdFocusRestartSession: token });
      assert.equal(evidence.before.globalMarker, token);
      assert.deepEqual(evidence.before.extensionPages, []);

      evidence.activeCycle = await e.restartSession(); native = evidence.activeCycle.after;
      evidence.restored = await wait(read, state => {
        requireFocusRestartState(evidence.before, state, { active: true, restarted: true });
        requireFocusRestartCycle(evidence.before, state, evidence.activeCycle);
      }, 'active Hardcore session at the original deadline before extension UI');
      await wait(activity, log => requireFocusRestartActivity(log, e.id), 'native ActivityLog observes genuine read calls');
      const restoredOptions = await e.openOptions(), restoredPopup = await e.openPopup();
      await expect(restoredOptions.locator('#focus-session-banner')).toBeVisible();
      await expect(restoredPopup.locator('#focus-active-view')).toBeVisible();
      evidence.afterReaders = await read();
      requireFocusRestartState(evidence.before, evidence.afterReaders, { active: true, restarted: true });
      await e.assertBlocked(urls.active, 'focus');
      assert.equal(hits(urls.active), 1, 'matching origin receives no request while Focus is active');
      evidence.completed = await wait(async () => ({ state: await read(), activity: activity() }), value =>
        requireFocusRestartCompletion(evidence.before, value.state, value.activity),
      'one real native completion at the original deadline', Math.max(0, evidence.before.focusSession.focusEndTime - Date.now()) + 15_000);
      const afterFocus = await e.newPage(urls.active);
      assert.equal(afterFocus.url(), urls.active); assert.equal(hits(urls.active), 2, 'same origin is reachable after natural completion');
      await e.assertBlocked(urls.background, 'always');
      assert.equal(hits(urls.background), 0, 'Basic protection remains before the origin');
      await keepControl();
      evidence.completedCycle = await e.restartSession(); native = evidence.completedCycle.after;
      evidence.afterSecondRestart = await wait(read, state => {
        requireFocusRestartState(evidence.before, state, { active: false, restarted: true });
        requireFocusRestartCycle(evidence.completed.state, state, evidence.completedCycle);
      }, 'completed state and one statistic survive another restart before UI');
      const finalOptions = await e.openOptions(), finalPopup = await e.openPopup();
      await expect(finalOptions.locator('#focus-session-banner')).toBeHidden();
      await expect(finalPopup.locator('#focus-active-view')).toBeHidden();
      evidence.final = await read();
      requireFocusRestartState(evidence.before, evidence.final, { active: false, restarted: true });
      evidence.secondProcessActivity = await wait(activity, log => requireFocusRestartActivity(log, e.id), 'second process native read control');
      assert.deepEqual(focusRestartDeliveries(evidence.secondProcessActivity), [], 'no replayed native completion');
      assert.deepEqual(e.pageErrors, []);
    } finally {
      evidence.requests = server.requests;
      try { await info.attach('native-manual-focus-restart', { contentType: 'application/json', body: JSON.stringify(evidence, null, 2) }); }
      finally { await server.close(); }
    }
  });

test('Manual Hardcore Focus expires while Chrome is fully closed and is recovered once before extension UI',
  { tag: ['@native-visibility', '@native-startup-restore', '@native-activity-log'] }, async ({ extension: e }, info) => {
    assert.equal(info.project.use.headless, false);
    const server = await createStartupFixture(); e.startupFixture = server;
    const { urls } = server, token = randomUUID();
    const evidence = { schemaVersion: 1, scenario: '135', token, profile: e.profile, urls,
      scope: 'headed persistent Chromium fully closed across a real deadline; read-only pre-UI recovery; no clock or alarm changes' };
    let native = await e.nativeOwner.diagnostics();
    const read = async () => ({ ...await e.worker.evaluate(readFocusRestartSnapshot),
      processId: native.pid, profile: e.profile,
      extensionPages: e.context.pages().filter(page => page.url().startsWith(`chrome-extension://${e.id}/`)).map(page => page.url()) });
    const activity = () => e.nativeOwner.activity.snapshot(e.id);
    const hits = url => server.requests.filter(request => request.host === new URL(url).hostname &&
      request.path === new URL(url).pathname).length;
    const wait = async (readValue, accept, message) => {
      let value;
      await expect.poll(async () => {
        value = await readValue(); evidence.lastObservation = { phase: message, value };
        try { accept(value); return true; }
        catch (error) { evidence.lastPendingAssertion = String(error); return false; }
      }, { message, timeout: 15_000, intervals: [250] }).toBe(true);
      return value;
    };
    const keepControl = async () => {
      const control = e.context.pages().find(page => page.url() === urls.control);
      assert.ok(control, 'ordinary control tab survives without restoring extension UI');
      await control.bringToFront();
      for (const page of e.context.pages()) if (page !== control) await page.close();
    };
    try {
      assert.ok(e.nativeOwner.activity, 'owned native ActivityLog captures startup before observers attach');
      const rule = (id, blockURL, assignments) => ({ id, blockURL, redirectURL: '', category: 'social', isWhitelist: false, assignments });
      await e.seed({ rules: [
        rule(21, 'unused-offline-budget.bd-e2e.test', [assignment(), assignment('list-1')]),
        rule(22, new URL(urls.active).hostname, [{ ...assignment('list-1'), blockingMode: 'always', dailyLimit: null }]),
        rule(23, new URL(urls.background).hostname, [{ ...assignment(), blockingMode: 'always', dailyLimit: null }])
      ], rawUsage: { version: 2, usageSeconds: { '21:general': 123, '21:list-1': 43 },
        usageRemaindersMs: { '21:general': 417, '21:list-1': 991 }, lastSample: null } });
      const options = await e.openOptions(); await e.reconcile(options);
      await expect.poll(async () => (await e.state()).dnr.map(rule => rule.id)).toEqual([23]);
      const inactiveUsage = (await e.state()).dailyRuleUsage;
      const allowed = await e.newPage(urls.active);
      assert.equal(allowed.url(), urls.active); assert.equal(hits(urls.active), 1, 'native HTTP positive control');
      const popup = await e.openPopup();
      await popup.locator('#focus-duration').fill('1');
      await popup.locator('#focus-hardcore-mode').check();
      await popup.locator('#start-focus-btn').click();
      await expect(popup.locator('#focus-active-view')).toBeVisible();
      await expect.poll(async () => (await e.state()).dnr.map(rule => rule.id).sort((a, b) => a - b)).toEqual([21, 22, 23]);
      await e.assertBlocked(urls.active, 'focus');
      assert.equal(hits(urls.active), 1, 'active Focus blocks before the origin');
      const control = await e.newPage(urls.control); await control.bringToFront();
      await keepControl();
      await e.worker.evaluate(async token => {
        globalThis.__bdFocusRestartGlobal = token;
        await chrome.storage.local.set({ __bdFocusRestartMarker: token });
        await chrome.storage.session.set({ __bdFocusRestartSession: token });
      }, token);
      evidence.before = await read();
      requireFocusRestartState(evidence.before, evidence.before, { active: true });
      assert.deepEqual(evidence.before.dailyRuleUsage, inactiveUsage);
      assert.deepEqual(evidence.before.extensionPages, []);
      assert.equal(evidence.before.globalMarker, token);
      assert.deepEqual(evidence.before.session, { __bdFocusRestartSession: token });
      // The normal Browser.close receipt must prove exit before the deadline.
      // Real wall time passes with no browser process; no Date/alarm rewriting.
      const closedMs = Math.max(8000, evidence.before.focusSession.focusEndTime - Date.now() + 1000);
      evidence.expiryCycle = await e.restartSession({ closedMs }); native = evidence.expiryCycle.after;
      evidence.recovered = await wait(async () => ({ state: await read(), activity: activity() }), value =>
        requireFocusOfflineRecovery(evidence.before, value.state, evidence.expiryCycle, value.activity),
      'expired Focus is saved once before Popup, Options or application messages');
      const released = await e.newPage(urls.active);
      assert.equal(released.url(), urls.active); assert.equal(hits(urls.active), 2, 'Focus-only origin is reachable after recovery');
      await e.assertBlocked(urls.background, 'always');
      assert.equal(hits(urls.background), 0, 'Basic rule still blocks before the origin');
      const restoredOptions = await e.openOptions(), restoredPopup = await e.openPopup();
      await expect(restoredOptions.locator('#focus-session-banner')).toBeHidden();
      await expect(restoredPopup.locator('#focus-active-view')).toBeHidden();
      evidence.afterReaders = await read();
      requireFocusRestartState(evidence.before, evidence.afterReaders, { active: false, restarted: true });
      requireFocusOfflineActivity(evidence.before, activity());
      await keepControl();
      evidence.completedCycle = await e.restartSession(); native = evidence.completedCycle.after;
      evidence.afterSecondRestart = await wait(async () => ({ state: await read(), activity: activity() }), value => {
        requireFocusRestartState(evidence.before, value.state, { active: false, restarted: true });
        requireFocusRestartCycle(evidence.afterReaders, value.state, evidence.completedCycle);
        requireFocusOfflineActivity(evidence.before, value.activity, { completion: false });
      }, 'another full restart keeps one completion with no replay before extension UI');
      const finalOptions = await e.openOptions(), finalPopup = await e.openPopup();
      await expect(finalOptions.locator('#focus-session-banner')).toBeHidden();
      await expect(finalPopup.locator('#focus-active-view')).toBeHidden();
      evidence.final = await read();
      requireFocusRestartState(evidence.before, evidence.final, { active: false, restarted: true });
      requireFocusOfflineActivity(evidence.before, activity(), { completion: false });
      assert.deepEqual(e.pageErrors, []);
    } finally {
      evidence.requests = server.requests;
      try { await info.attach('native-offline-focus-restart', { contentType: 'application/json', body: JSON.stringify(evidence, null, 2) }); }
      finally { await server.close(); }
    }
  });

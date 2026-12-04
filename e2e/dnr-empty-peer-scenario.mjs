import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { readOwnedRegistry, readPersistedDynamicRules, requireEmptyPeerEvidence } from './dnr-empty-peer-fixture.mjs';

async function until(read, check, label) {
  const deadline = Date.now() + 15000; let value;
  do { value = await read(); if (check(value)) return value; await new Promise(resolve => setTimeout(resolve, 100)); }
  while (Date.now() < deadline);
  assert.fail(`${label}: ${JSON.stringify(value)}`);
}
const assignment = () => ({ listId: 'general', disabledByUser: false, blockingMode: 'always', dailyLimit: null, schedule: null });
const send = (page, payload) => page.evaluate(payload => chrome.runtime.sendMessage({ type: 'rules:update', payload }), payload);
const readApi = page => page.evaluate(async () => {
  try { return { success: true, rules: await chrome.declarativeNetRequest.getDynamicRules() }; }
  catch (error) { return { success: false, error: { name: error.name, message: error.message } }; }
});
async function navigate(e, http, url) {
  const hits = () => http.requests.filter(row => row.url === url.split('#')[0]).length;
  const before = hits(), page = await e.newPage();
  try {
    try { await page.goto(url); }
    catch (error) { if (!page.url().startsWith(`chrome-extension://${e.id}/blocked.html`)) throw error; }
    await until(() => page.url(), value => value.startsWith(`chrome-extension://${e.id}/blocked.html`), 'real native block');
    await page.locator('#blockedHeading').waitFor({ state: 'visible' });
    return { requestedUrl: url, url: page.url(), originHits: hits() - before };
  } finally { await page.close(); }
}

export async function runEmptyPeerScenario(e, f, report) {
  const basic = { id: 1291, blockURL: `${f.http.origin}/pending`, redirectURL: '', category: 'social',
    isWhitelist: false, assignments: [assignment()] };
  const guards = [1297, 1298, 1299].map(id => ({ ...basic, id, blockURL: `${f.http.origin}/unused-${id}` }));
  await e.seed({ pro: false, rules: [basic, ...guards] });
  let probe = await e.newPage(`chrome-extension://${e.id}/manifest.json`);
  const update = async blockURL => {
    const state = await e.state();
    return send(probe, { ruleId: 1291, assignmentListId: 'general', blockURL, redirectURL: '', assignment: assignment(),
      expectedGeneration: state.rulesGeneration ?? null, expectedRevision: state.ruleRevisions?.[1291] ?? null,
      expectedListRevisions: state.ruleListRevisions || {} });
  };
  report.setup = await update(`${f.http.origin}/protected`); assert.equal(report.setup.success, true, JSON.stringify(report.setup));
  await until(() => readApi(probe), value => value.success && value.rules.some(rule => rule.id === 1291), 'native Basic rule installed');
  const seeded = await e.state();
  await e.writeLocal({ dailyRuleUsage: { ...seeded.dailyRuleUsage,
    usageSeconds: { '1299:general': 123, '1298:general': 43, '1297:general': 60 },
    usageRemaindersMs: { '1299:general': 417, '1298:general': 991 }, lastSample: null } });
  report.beforeUsage = (await e.state()).dailyRuleUsage;
  report.registryBefore = await readOwnedRegistry(e, report.installations);
  const allowed = await e.newPage(`${f.http.origin}/allowed`);
  assert.equal(await allowed.locator('h1').textContent(), 'BD navigation fixture'); await allowed.close();
  report.warmNavigation = await navigate(e, f.http, `${f.http.origin}/protected#warm%2Ffragment`);
  await e.worker.evaluate(async token => {
    globalThis.__bdEmptyPeerRestart = token;
    await chrome.storage.local.set({ __bdEmptyPeerRestart: token });
    await chrome.storage.session.set({ __bdEmptyPeerRestart: token });
  }, f.token);
  await probe.close();
  const owner = e.nativeOwner; report.beforePid = (await owner.diagnostics()).pid;
  await e.saveTrace('empty-peer-before-restart');
  const command = await e.nativeBrowser.newBrowserCDPSession();
  await command.send('Browser.close'); report.exit = await owner.waitForExit();
  assert.equal(report.exit.exitCode, 0); assert.equal(report.exit.signalCode, null);
  // Clear references only after the owned process has genuinely exited.
  e.context = e.nativeBrowser = e.nativeOwner = e.worker = null; e.options = [];
  report.persistedRules = await readPersistedDynamicRules(e.profile, e.id);
  await e.launch({ beforeExtensionProbe: async () => {
    report.afterPid = (await e.nativeOwner.diagnostics()).pid;
    report.firstNavigation = await navigate(e, f.http, `${f.http.origin}/protected#cold%2Ffragment`);
  } });
  report.registryAfter = await readOwnedRegistry(e, report.installations);
  probe = await e.newPage(`chrome-extension://${e.id}/manifest.json`);
  report.api = await readApi(probe);
  assert.equal(report.api.success, true, JSON.stringify(report.api));
  report.markerAfter = await e.worker.evaluate(async () => ({
    local: (await chrome.storage.local.get('__bdEmptyPeerRestart')).__bdEmptyPeerRestart ?? null,
    session: (await chrome.storage.session.get('__bdEmptyPeerRestart')).__bdEmptyPeerRestart ?? null,
    global: globalThis.__bdEmptyPeerRestart ?? null
  }));
  report.edit = await update(`${f.http.origin}/edited`); assert.equal(report.edit.success, true, JSON.stringify(report.edit));
  await until(() => readApi(probe), value => value.success && value.rules.some(rule => JSON.stringify(rule.condition).includes('/edited')),
    'actual rule edit applied');
  report.editedNavigation = await navigate(e, f.http, `${f.http.origin}/edited#edited%2Ffragment`);
  const released = await e.newPage();
  try {
    const response = await released.goto(`${f.http.origin}/protected?released`);
    report.oldDestination = { status: response.status(), heading: await released.locator('h1').textContent() };
  } finally { await released.close(); }
  report.afterUsage = (await e.state()).dailyRuleUsage;
  report.helper.sha256After = createHash('sha256').update(await readFile(path.join(f.directory, 'manifest.json'))).digest('hex');
  requireEmptyPeerEvidence(report);
}

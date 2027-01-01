import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {READER_TAB_COUNT, usesPreparedReaderTabs, preparedReaderTabs} from '../e2e/prepared-reader-tabs.mjs';
import {temporaryExtensionOptions, persistentStartupArgs, requiresNativeInstallReadiness} from '../e2e/native-install.mjs';

function responseTags() {
  const source = readFileSync(new URL('../e2e/dnr-response.spec.mjs', import.meta.url), 'utf8');
  const registrations = [];
  vm.runInNewContext(source.replace(/^import[^\n]*\n/gm, ''), {
    dnrResponseScenarios: [{title: 'response scenario', run() {}}],
    test: (_title, options) => registrations.push(JSON.parse(JSON.stringify(options)))
  });
  assert.equal(registrations.length, 1);
  return registrations[0].tag;
}

async function launch(tags, {failPersistent = false, earlyPopup = false, platform = 'linux'} = {}) {
  const source = readFileSync(new URL('../e2e/fixtures.mjs', import.meta.url), 'utf8');
  const body = source.slice(source.indexOf('export class ExtensionHarness'), source.indexOf('export const test ='))
    .replace('export class ExtensionHarness', 'class ExtensionHarness');
  const calls = [], id = 'owned', worker = {url: () => 'chrome-extension://owned/scripts/service_worker.js', async evaluate() { return true; }};
  const readerTabs = usesPreparedReaderTabs(platform, tags);
  const bankPages = Array.from({length: READER_TAB_COUNT}, (_, index) => ({
    url: () => 'about:blank', isClosed: () => false, async bringToFront() { calls.push({type: 'activate prepared tab', index}); }
  }));
  const context = {on() {}, serviceWorkers: () => [worker], async newPage() {
    calls.push({type: 'create page'}); throw new Error('unexpected scenario page creation');
  }, pages: () => readerTabs ? bankPages : [
    {url: () => 'about:blank'},
    {url: () => `chrome-extension://${id}/options/options.html`, async close() { calls.push({type: 'close install page'}); }}
  ]};
  const owner = {endpoint: 'http://127.0.0.1:1234', webSocketDebuggerUrl: 'ws://owned/browser',
    diagnostics: async () => ({pid: 123})};
  const browser = {contexts: () => [context]};
  const expect = value => ({toBeTruthy() { assert.ok(value); }, toBe(expected) { assert.equal(value, expected); }});
  expect.poll = read => ({async toBe(expected) { assert.equal(await read(), expected); }});
  const dependencies = {
    process: {platform, env: {}}, path, expect, temporaryExtensionOptions, persistentStartupArgs,
    READER_TAB_COUNT, usesPreparedReaderTabs, preparedReaderTabs,
    requiresNativeInstallReadiness,
    freePort: async () => 1234,
    chromium: {executablePath: () => '/pinned/chromium', async launchPersistentContext(profile, options) {
      calls.push({type: 'persistent', profile, options});
      if (failPersistent) throw new Error('Controlled high-level launch stall boundary');
      return context;
    }},
    launchNativeChromium: async config => { calls.push({type: 'native process', config}); return owner; },
    installNativeStartupExtension: async () => { calls.push({type: 'native add-on installed'}); return {id}; },
    readFile: async () => JSON.stringify({header: {message: 'Site Blocker'}}),
    connectPreparedNativeBrowser: async (_type, actualOwner, options) => {
      assert.equal(actualOwner, owner);
      calls.push({type: 'native preparation', options});
      if (options.install) {
        await options.install(browser);
        calls.push({type: 'wait for localized Options'});
      }
      await options.onPrepared({installReady: {title: 'Site Blocker'}});
      return browser;
    },
    extensionWorker: async () => ({worker, identity: {id}}),
    requireNativeI18n: async (_e, actualWorker) => { assert.equal(actualWorker, worker); calls.push({type: 'native i18n'}); }
  };
  const C = vm.runInNewContext(body + '\nExtensionHarness;', dependencies);
  const e = Object.create(C.prototype);
  Object.assign(e, {extensionPath: '/owned/response-runtime', profile: '/owned/test-profile', installed: false,
    manifest: {version: '5.7.7'}, testInfo: {tags, project: {use: {headless: false}}, annotations: [],
      async attach() {}}, async configureContext() { calls.push({type: 'context configuration'}); }});
  await e.launch(earlyPopup ? { afterPersistentInstall: async (installedContext, details) => {
    assert.equal(installedContext, context);
    assert.equal(details.id, id);
    assert.equal(details.browserPid, 123);
    await new Promise(resolve => setImmediate(resolve));
    calls.push({type: 'early Popup interaction'});
  } } : {});
  return {calls, harness: e};
}

// Execute the actual harness launch method and the real response spec metadata.
// Process/CDP methods are controlled models; this is not native DNR acceptance.
test('response spec uses bounded native installation preparation without visibility emulation changes', async () => {
  const {calls, harness} = await launch(responseTags(), {failPersistent: true});
  assert.equal(calls.some(call => call.type === 'persistent'), false);
  assert.equal(calls.filter(call => call.type === 'native process').length, 1);
  const prepared = calls.find(call => call.type === 'native preparation').options;
  assert.equal(prepared.noDefaults, false);
  assert.equal(prepared.prepareOptions.waitForInstall, true);
  assert.equal(prepared.prepareOptions.installTitle, 'Site Blocker');
  assert.equal(calls.filter(call => call.type === 'native i18n').length, 1);
  assert.equal(harness.installed, true);
});

test('ordinary scenarios still use the persistent-context path', async () => {
  const {calls} = await launch([]);
  assert.equal(calls.filter(call => call.type === 'persistent').length, 1);
  assert.equal(calls.some(call => call.type === 'native process'), false);
});

test('native visibility scenarios retain their original noDefaults connection', async () => {
  const {calls} = await launch(['@native-visibility']);
  assert.equal(calls.find(call => call.type === 'native preparation').options.noDefaults, true);
  assert.equal(calls.some(call => call.type === 'native i18n'), false);
});

test('the fresh install Popup interaction runs after native install and before Options readiness', async () => {
  const {calls, harness} = await launch([], {earlyPopup: true, failPersistent: true});
  const native = calls.find(call => call.type === 'native process');
  assert.ok(native.config.args.every(arg => !arg.startsWith('--load-extension=')));
  assert.equal(calls.find(call => call.type === 'native preparation').options.prepareOptions.waitForInstall, true);
  assert.deepEqual(calls.map(call => call.type), ['native process', 'native preparation', 'native add-on installed',
    'early Popup interaction', 'wait for localized Options', 'context configuration', 'close install page']);
  assert.equal(harness.installed, true);
});

test('the actual macOS reader harness uses all six native pages with no later context.newPage', async () => {
  const {calls, harness} = await launch(['@native-reader-tabs'], {platform: 'darwin'});
  const prepared = calls.find(call => call.type === 'native preparation').options;
  assert.equal(prepared.prepareOptions.blankPageCount, 6);
  assert.equal(prepared.noDefaults, false);
  const pages = [];
  for (let i = 0; i < 6; i++) pages.push(await harness.createScenarioPage());
  assert.equal(new Set(pages).size, 6);
  harness.assertReaderTabsConsumed();
  assert.equal(calls.filter(call => call.type === 'activate prepared tab').length, 6);
  assert.equal(calls.filter(call => call.type === 'create page').length, 0);
  await assert.rejects(harness.createScenarioPage(), /exhausted/);
});

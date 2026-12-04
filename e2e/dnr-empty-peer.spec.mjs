import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'playwright/test';
import { ExtensionHarness } from './fixtures.mjs';
import { expectedVersion } from './target-version.mjs';
import { startNativeWindowManager } from './native-window-manager.mjs';
import { installNativeStartupExtension } from './native-install.mjs';
import { createEmptyPeerFixture } from './dnr-empty-peer-fixture.mjs';
import { runEmptyPeerScenario } from './dnr-empty-peer-scenario.mjs';

test('129: persistent empty DNR peer preserves native rules and blocking across a full browser restart',
  { tag: ['@native-visibility', '@native-startup-restore'] }, async ({}, info) => {
    assert.equal(info.project.use.headless, false, 'persistent native Load unpacked needs a headed desktop');
    const source = path.resolve(process.env.BD_EXTENSION_PATH || fileURLToPath(new URL('..', import.meta.url)));
    const manifest = JSON.parse(await readFile(path.join(source, 'manifest.json'), 'utf8'));
    assert.equal(manifest.version, expectedVersion);
    const f = await createEmptyPeerFixture(), profile = await mkdtemp(path.join(tmpdir(), 'bd-empty-peer-profile-'));
    const e = new ExtensionHarness(profile, info, manifest, source);
    e.navigationFixture = f.http; e.allowNativeUpgradeManager = true;
    const evidence = { version: manifest.version, token: f.token, installations: f.installations,
      helper: { manifest: f.manifest, sha256Before: f.sha256 },
      scope: 'persistent Chromium desktop process restart; first controlled request before fresh extension UI and harness worker/API selection' };
    let desktop, primary;
    e.beforePersistentInstall = async (browser, options) => {
      const installed = await installNativeStartupExtension(browser, f.directory, f.manifest.version, 15000, options);
      f.installations.push(installed); evidence.helper.id = installed.id;
    };
    try {
      desktop = await startNativeWindowManager(info.outputPath('desktop'));
      await e.launch();
      f.installations.push(e.startupInstallation); evidence.mainId = e.id;
      await runEmptyPeerScenario(e, f, evidence);
      assert.deepEqual(e.pageErrors, []);
    } catch (error) { evidence.primaryError = String(error); primary = error; }
    finally {
      const cleanup = [() => e.close(), () => desktop?.close(), () => f.close(),
        async () => { if (e.browserCleanupComplete) await rm(profile, { recursive: true, force: true }); }];
      for (const action of cleanup) try { await action(); }
      catch (error) { (evidence.cleanupErrors ||= []).push(String(error)); primary ||= error; }
      await info.attach('native-empty-dnr-peer', { contentType: 'application/json', body: JSON.stringify(evidence) });
    }
    if (primary) throw primary;
  });

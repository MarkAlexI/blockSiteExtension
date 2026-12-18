import { test } from './fixtures.mjs';
import { closeBehaviorScenarios } from './close-behavior-scenarios.mjs';
import { startNativeWindowManager } from './native-window-manager.mjs';
import { nativeTabShortcutBackend } from './native-tab-shortcut.mjs';

// Prepare the managed desktop before the extension fixture launches Chromium,
// as in the other scenarios that deliver XTEST input to an owned native window.
let desktop, keyboard;
test.beforeAll(async ({}, testInfo) => {
  desktop = await startNativeWindowManager(testInfo.outputPath('desktop'));
  keyboard = await nativeTabShortcutBackend();
});
test.afterAll(async () => { await desktop?.close(); });
for (const scenario of closeBehaviorScenarios) {
  test(scenario.title, { tag: scenario.tags }, async ({ extension }, testInfo) => {
    await testInfo.attach('native-close-desktop', { contentType: 'application/json',
      body: JSON.stringify({ desktop: desktop.evidence, keyboard }) });
    await scenario.run(extension);
  });
}

import { test } from './fixtures.mjs';
import { popupReopenScenarios } from './popup-reopen-scenarios.mjs';
import { startNativeWindowManager } from './native-window-manager.mjs';
import { nativeTabShortcutBackend } from './native-tab-shortcut.mjs';

let desktop;
test.beforeAll(async ({}, testInfo) => {
  desktop = await startNativeWindowManager(testInfo.outputPath('desktop'));
  await nativeTabShortcutBackend();
});
test.afterAll(async () => { await desktop?.close(); });
for (const scenario of popupReopenScenarios) {
  test(scenario.title, { tag: scenario.tags }, async ({ extension }) => scenario.run(extension));
}

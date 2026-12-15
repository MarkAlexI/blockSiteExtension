import { test } from './fixtures.mjs';
import { dialogScenarios } from './dialog-scenarios.mjs';
for (const scenario of dialogScenarios) {
  // These assertions require the real native catalog before install UI cleanup.
  test(scenario.title, { tag: '@native-i18n' }, async ({ extension }) => scenario.run(extension));
}

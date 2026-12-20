import { test } from './fixtures.mjs';
import { backupImportScenarios } from './backup-import-scenarios.mjs';
for (const scenario of backupImportScenarios) {
  test(scenario.title, { tag: scenario.tags || [] }, async ({ extension }) => scenario.run(extension));
}

import { test } from './fixtures.mjs';
import { passwordDialogScenarios } from './password-dialog-scenarios.mjs';
import { passwordRecoveryScenarios } from './password-recovery-scenarios.mjs';
for (const scenario of [...passwordDialogScenarios, ...passwordRecoveryScenarios]) {
  test(scenario.title, { tag: scenario.tags || [] }, async ({ extension }) => scenario.run(extension));
}

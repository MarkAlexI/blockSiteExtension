import { test } from './fixtures.mjs';
import { startupGateScenarios } from './startup-gate-scenarios.mjs';

for (const scenario of startupGateScenarios) {
  test(scenario.title, { tag: ['@native-visibility', '@native-startup-gate'] }, async ({ extension }) => scenario.run(extension));
}

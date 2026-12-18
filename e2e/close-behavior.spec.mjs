import { test } from './fixtures.mjs';
import { closeBehaviorScenarios } from './close-behavior-scenarios.mjs';
for (const scenario of closeBehaviorScenarios) {
  test(scenario.title, { tag: scenario.tags }, async ({ extension }) => scenario.run(extension));
}

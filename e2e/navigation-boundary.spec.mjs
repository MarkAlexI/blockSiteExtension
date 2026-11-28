import { test } from './fixtures.mjs';
import { navigationBoundaryScenarios } from './navigation-boundary-scenarios.mjs';

for (const scenario of navigationBoundaryScenarios) {
  test(scenario.title, { tag: '@native-visibility' }, async ({ extension }) => scenario.run(extension));
}

import { test } from './fixtures.mjs';
import { navigationBoundaryScenarios } from './navigation-boundary-scenarios.mjs';
import { navigationPendingScenarios } from './navigation-pending-scenarios.mjs';

for (const scenario of [...navigationBoundaryScenarios, ...navigationPendingScenarios]) {
  test(scenario.title, { tag: '@native-visibility' }, async ({ extension }) => scenario.run(extension));
}

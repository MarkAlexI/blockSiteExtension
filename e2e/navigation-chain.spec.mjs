import { test } from './fixtures.mjs';
import { navigationChainScenarios } from './navigation-chain-scenarios.mjs';

for (const scenario of navigationChainScenarios) {
  test(scenario.title, { tag: '@native-visibility' }, async ({ extension }) => scenario.run(extension));
}

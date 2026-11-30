import { test } from './fixtures.mjs';
import { navigationChainScenarios } from './navigation-chain-scenarios.mjs';

for (const scenario of navigationChainScenarios) {
  test(scenario.title, { tag: ['@native-visibility', ...(scenario.nativeCompletion ? ['@native-completion-gate'] : []),
    ...(scenario.secureCompletion ? ['@native-completion-https'] : [])] },
    async ({ extension }) => scenario.run(extension));
}

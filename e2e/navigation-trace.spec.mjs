import { test } from './fixtures.mjs';
import { navigationTraceScenarios } from './navigation-trace-scenarios.mjs';

for (const scenario of navigationTraceScenarios) test(scenario.title,
  { tag: ['@native-visibility', '@native-navigation-trace'] }, async ({ extension }) => {
    await scenario.run(extension);
  });

import { test } from './fixtures.mjs';
import { frameRequestScenarios } from './frame-request-scenarios.mjs';

for (const scenario of frameRequestScenarios) test(scenario.title,
  { tag: ['@native-visibility', '@native-frame-requests'] }, async ({ extension }) => {
    await scenario.run(extension);
  });

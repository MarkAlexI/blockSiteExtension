import { test } from './fixtures.mjs';
import { dnrPriorityScenarios } from './dnr-priority-scenarios.mjs';

for (const scenario of dnrPriorityScenarios) test(scenario.title,
  { tag: ['@native-visibility', '@native-dnr-priorities'] }, async ({ extension }) => {
    await scenario.run(extension);
  });

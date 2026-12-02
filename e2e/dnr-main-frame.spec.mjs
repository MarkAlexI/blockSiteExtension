import { test } from './fixtures.mjs';
import { dnrMainFrameScenarios } from './dnr-main-frame-scenarios.mjs';

for (const scenario of dnrMainFrameScenarios) test(scenario.title,
  { tag: ['@native-visibility', '@native-dnr-main-frame'] }, async ({ extension }) => {
    await scenario.run(extension);
  });

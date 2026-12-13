import { test } from './fixtures.mjs';
import { urlSafetyScenarios } from './url-safety-scenarios.mjs';
import { urlSerializationScenarios } from './url-serialization-scenarios.mjs';

for (const scenario of [...urlSafetyScenarios, ...urlSerializationScenarios]) {
  test(scenario.title, { tag: scenario.tags || [] }, async ({ extension }) => scenario.run(extension));
}

import { test } from './fixtures.mjs';
import { urlSafetyScenarios } from './url-safety-scenarios.mjs';
import { urlSerializationScenarios } from './url-serialization-scenarios.mjs';
import { urlCanonicalizationScenarios } from './url-canonicalization-scenarios.mjs';

for (const scenario of [...urlSafetyScenarios, ...urlSerializationScenarios, ...urlCanonicalizationScenarios]) {
  test(scenario.title, { tag: scenario.tags || [] }, async ({ extension }) => scenario.run(extension));
}

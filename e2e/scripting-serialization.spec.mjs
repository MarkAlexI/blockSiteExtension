import { test } from './fixtures.mjs';
import { scriptingSerializationScenarios } from './scripting-serialization-scenarios.mjs';

for (const scenario of scriptingSerializationScenarios) {
  test(scenario.title, { tag: ['@native-visibility', '@scripting-serialization'] }, async ({ extension }) => scenario.run(extension));
}

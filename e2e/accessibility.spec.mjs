import { test } from './fixtures.mjs';
import { accessibilityScenarios } from './accessibility-scenarios.mjs';
for (const scenario of accessibilityScenarios) {
  const tag = [
    ...(scenario.nativeViewport ? ['@native-visibility'] : []),
    ...(scenario.nativeI18n ? ['@native-i18n'] : [])
  ];
  test(scenario.title, { tag }, async ({ extension }) => scenario.run(extension));
}

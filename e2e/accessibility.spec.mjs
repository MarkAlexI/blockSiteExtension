import { test } from './fixtures.mjs';
import { accessibilityScenarios } from './accessibility-scenarios.mjs';
for (const scenario of accessibilityScenarios) {
  // Every accessibility scenario reads localized names or status text. Finish
  // native install/catalog readiness before any expected UI value is read.
  const tag = [
    '@native-i18n',
    ...(scenario.nativeViewport ? ['@native-visibility'] : [])
  ];
  test(scenario.title, { tag }, async ({ extension }) => scenario.run(extension));
}

import { test } from './fixtures.mjs';
import { urlSafetyScenarios } from './url-safety-scenarios.mjs';
import { urlSerializationScenarios } from './url-serialization-scenarios.mjs';
import { urlCanonicalizationScenarios } from './url-canonicalization-scenarios.mjs';
import { urlBoundaryScenarios } from './url-boundary-scenarios.mjs';
import { urlSpecialEncodingScenarios } from './url-special-encoding-scenarios.mjs';
import { urlIpv4Scenarios } from './url-ipv4-scenarios.mjs';
import { urlIpv6Scenarios } from './url-ipv6-scenarios.mjs';
import { urlAuthorityScenarios } from './url-authority-scenarios.mjs';
import { urlBackslashScenarios } from './url-backslash-scenarios.mjs';
import { urlControlsScenarios } from './url-controls-scenarios.mjs';
import { urlPaddingScenarios } from './url-padding-scenarios.mjs';

for (const scenario of [...urlSafetyScenarios, ...urlSerializationScenarios, ...urlCanonicalizationScenarios, ...urlSpecialEncodingScenarios, ...urlBoundaryScenarios, ...urlIpv4Scenarios, ...urlIpv6Scenarios, ...urlAuthorityScenarios, ...urlBackslashScenarios, ...urlControlsScenarios, ...urlPaddingScenarios]) {
  test(scenario.title, { tag: scenario.tags || [] }, async ({ extension }) => scenario.run(extension));
}

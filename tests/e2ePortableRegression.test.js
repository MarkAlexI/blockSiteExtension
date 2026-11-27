import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { urlSafetyScenarios } from '../e2e/url-safety-scenarios.mjs';
import { accessibilityScenarios } from '../e2e/accessibility-scenarios.mjs';
import { createDnrRuleFactory, assignDnrRulePriorities, getBlacklistTargetKey } from '../rules/dnrRuleFactory.js';
import { createDnrRuleMatcher } from '../rules/urlRuleMatcher.js';
import { authorizeRedirect } from '../utils/redirectAuthorization.js';

// API-model regression for the shared E2E bodies. The URL-shaped pipe encoding
// comes from Chromium CI's actual installed filter, not a native browser run.
function fixture() {
  const id = 'a'.repeat(32);
  const runtime = { id, getURL: name => `chrome-extension://${id}/${name}` };
  const factory = createDnrRuleFactory(runtime.getURL);
  let rules = [], dnr = [], generation = null;
  let navigationCount = 0;
  const statistics = { totalRedirects: 0 };
  function compile() {
    dnr = assignDnrRulePriorities(rules.map(row => {
      const native = factory(row.id, row.blockURL, row.redirectURL, 'always');
      try {
        new URL(/^https?:/i.test(row.blockURL) ? row.blockURL : `https://${row.blockURL}`);
        native.condition.urlFilter = native.condition.urlFilter.replace(/\|$/, '%7C');
      } catch { /* Advanced filter syntax is not passed through URL serialization. */ }
      return native;
    }));
  }
  runtime.sendMessage = (message, callback) => {
    assert.equal(message.type, 'rules:add');
    const target = message.payload;
    let result;
    if (rules.some(row => getBlacklistTargetKey(row.blockURL) === getBlacklistTargetKey(target.blockURL))) {
      result = { success: false, error: { code: 'rule_already_exists' } };
    } else {
      rules = [...rules, { ...target, id: Math.max(0, ...rules.map(row => row.id)) + 1,
        assignments: [target.assignment], isWhitelist: false }];
      generation = `generation-${rules.length}`;
      compile(); result = { success: true, syncPending: false };
    }
    callback?.(structuredClone(result));
    return Promise.resolve(structuredClone(result));
  };
  const api = { runtime };
  const evaluate = async (fn, input) => structuredClone(await runInNewContext(
    `(${fn.toString()})(input)`, { chrome: api, input,
      document: { querySelector: () => ({ textContent: 'BD E2E fixture' }) } }));
  const page = url => ({ evaluate, async url() { return url; } });
  async function navigate(url) {
    assert.ok(++navigationCount <= 32, 'the modeled redirect chain must terminate');
    const native = createDnrRuleMatcher(dnr)(url);
    if (!native) return url;
    const target = native.action.redirect.url;
    if (new URL(target).pathname !== '/redirect.html') return target;
    const verified = await authorizeRedirect({ sender: { id, url: target, frameId: 0 },
      runtimeApi: runtime, dnrApi: { getDynamicRules: async () => dnr }, isCurrent: () => true });
    if (!verified) return runtime.getURL('blocked.html');
    statistics.totalRedirects++;
    return navigate(verified.to);
  }
  return {
    // Deliberately omit the Firefox-only baseUrl property.
    async seed(input) { rules = structuredClone(input.rules || []); compile(); },
    async openOptions() { return page(runtime.getURL('options/options.html')); },
    async reconcile() { compile(); },
    async state() { return structuredClone({ rules, dnr, statistics, rulesGeneration: generation, ruleListRevisions: {} }); },
    async newPage(url) { return page(await navigate(url)); },
    async assertBlocked(url, reason) {
      const destination = await navigate(url);
      assert.equal(new URL(destination).pathname, '/blocked.html', `native filter must block ${url}`);
      if (reason) assert.equal(new URL(destination).searchParams.get('reason'), reason);
      return page(destination);
    }
  };
}

test('URL scenario 103 keeps its end anchor under captured Chromium pipe serialization', async () => {
  await urlSafetyScenarios.find(scenario => scenario.id === '103').run(fixture());
});

test('URL scenario 104 resolves blocked resources through the native runtime API without Firefox fixture fields', async () => {
  await urlSafetyScenarios.find(scenario => scenario.id === '104').run(fixture());
});

test('localized keyboard scenario requests native install readiness before its unchanged locale assertions', () => {
  const registrations = new Map();
  const source = readFileSync(new URL('../e2e/accessibility.spec.mjs', import.meta.url), 'utf8')
    .replace(/^import[^\n]+\n/gm, '');
  runInNewContext(source, { accessibilityScenarios, test(title, options) {
    registrations.set(title, Array.from(options.tag || []));
  } });
  const localized = accessibilityScenarios.find(scenario => scenario.id === '52');
  assert.ok(registrations.get(localized.title).includes('@native-i18n'));
  for (const scenario of accessibilityScenarios.filter(scenario => scenario.id !== '52')) {
    assert.equal(registrations.get(scenario.title).includes('@native-i18n'), false, scenario.id);
  }
});

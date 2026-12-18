import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { closeBehaviorScenarios } from '../e2e/close-behavior-scenarios.mjs';

// CDP setup model only. Native CloseWatcher, user activation and XTEST still
// require the real browser bodies; no mocked close event is accepted here.
function setup(navigation = { frameId: 'diagnostic-frame' }) {
  const calls = [], stopped = new Error('stop before the first native input');
  const diagnostic = {
    keyboard: { async press() { throw stopped; } },
    async evaluate() { calls.push({ name: 'cleanup' }); },
    async close() { calls.push({ name: 'close' }); }
  };
  const page = {
    keyboard: {}, url: () => 'chrome-extension://test-extension/options/options.html?source=close-test',
    async evaluate() { return { closeWatcher: true, popover: true }; },
    async bringToFront() { calls.push({ name: 'restore' }); }
  };
  const session = {
    async send(name, params) {
      calls.push({ name, params });
      if (name === 'Page.navigate') {
        // Check the actual selected resource against the shipped repository.
        const resource = new URL('..' + new URL(params.url).pathname, import.meta.url);
        const manifest = JSON.parse(await readFile(resource, 'utf8'));
        assert.equal(manifest.manifest_version, 3);
        return navigation;
      }
      assert.equal(name, 'Runtime.evaluate');
      assert.equal(params.userGesture, false, 'setup must not grant activation');
      assert.equal(params.returnByValue, true);
      return { result: { value: params.expression.includes('document.readyState') ? true : { activation: {}, inputsBefore: 0 } } };
    },
    async detach() { calls.push({ name: 'detach' }); }
  };
  return { calls, stopped, e: { async seed() {}, async openOptions() { return page; },
    context: { async newPage() { return diagnostic; }, async newCDPSession() { return session; } } } };
}

test('close diagnostic selects an existing root resource from nested Options without granting activation', async () => {
  const model = setup();
  await assert.rejects(closeBehaviorScenarios[0].run(model.e), error => error === model.stopped);
  assert.equal(model.calls.find(call => call.name === 'Page.navigate').params.url,
    'chrome-extension://test-extension/manifest.json');
  assert.equal(model.calls.filter(call => call.name === 'Runtime.evaluate').length, 2);
  assert.deepEqual(model.calls.slice(-4).map(call => call.name), ['detach', 'cleanup', 'close', 'restore']);
});

for (const navigation of [{ frameId: 'diagnostic-frame', errorText: 'net::ERR_FILE_NOT_FOUND' },
  { frameId: 'diagnostic-frame', isDownload: true }]) {
  test(`close diagnostic rejects failed navigation before readiness polling: ${JSON.stringify(navigation)}`, async () => {
    const model = setup(navigation);
    await assert.rejects(closeBehaviorScenarios[0].run(model.e), /fresh diagnostic navigation:/);
    assert.equal(model.calls.filter(call => call.name === 'Page.navigate').length, 1);
    assert.equal(model.calls.some(call => call.name === 'Runtime.evaluate'), false);
    assert.equal(model.calls.at(-1).name, 'detach');
  });
}

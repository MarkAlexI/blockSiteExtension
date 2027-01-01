import test from 'node:test';
import assert from 'node:assert/strict';
import { preparedReaderTabs, READER_TAB_COUNT, usesPreparedReaderTabs } from '../e2e/prepared-reader-tabs.mjs';
import { readerScenarios } from '../e2e/reader-scenarios.mjs';

function fakePages() {
  const activations = [];
  const pages = Array.from({ length: READER_TAB_COUNT }, (_, id) => ({
    id, closed: false, currentUrl: 'about:blank', isClosed() { return this.closed; }, url() { return this.currentUrl; },
    async bringToFront() { activations.push(this.id); }
  }));
  return { pages, activations };
}

test('preallocated native reader tabs are restricted to macOS reader #18, not #19/#20 or Linux', () => {
  assert.deepEqual(readerScenarios.filter(scenario => scenario.prepareReaderTabs).map(scenario => scenario.id), ['18']);
  for (const platform of ['darwin', 'linux', 'win32']) {
    assert.equal(usesPreparedReaderTabs(platform, ['@native-reader-tabs']), platform === 'darwin');
    assert.equal(usesPreparedReaderTabs(platform, ['@native-visibility']), false);
    assert.equal(usesPreparedReaderTabs(platform, []), false);
  }
});

test('the reader bank delivers distinct foreground tabs to two Options, Popup and three independent HTTP witnesses', async () => {
  const f = fakePages(), bank = preparedReaderTabs(f.pages);
  const used = [];
  for (const role of ['options-a', 'options-b', 'popup', 'witness-0', 'witness-1', 'witness-2']) {
    const page = await bank.take();
    assert.equal(page.url(), 'about:blank');
    page.currentUrl = 'https://fixture.test/' + role;
    used.push(page);
  }
  assert.deepEqual(used, f.pages);
  assert.deepEqual(f.activations, [0, 1, 2, 3, 4, 5]);
  bank.assertConsumed();
  await assert.rejects(bank.take(), /exhausted/);
});

test('missing, duplicate, closed or already navigated prepared reader tabs fail instead of falling back', async () => {
  const f = fakePages();
  assert.throws(() => preparedReaderTabs(f.pages.slice(1)), /six distinct fresh blank/);
  assert.throws(() => preparedReaderTabs([...f.pages.slice(1), f.pages[1]]), /six distinct fresh blank/);
  f.pages[0].closed = true;
  assert.throws(() => preparedReaderTabs(f.pages), /six distinct fresh blank/);
  f.pages[0].closed = false;
  f.pages[0].currentUrl = 'https://fixture.test';
  assert.throws(() => preparedReaderTabs(f.pages), /six distinct fresh blank/);
  f.pages[0].currentUrl = 'about:blank';
  const bank = preparedReaderTabs(f.pages);
  await bank.take();
  assert.throws(() => bank.assertConsumed(), /did not use all/);
  f.pages[1].currentUrl = 'https://fixture.test';
  await assert.rejects(bank.take(), /closed or navigated/);
  assert.deepEqual(f.activations, [0]);
});

test('a foreground failure propagates and never creates or retries another tab', async () => {
  const f = fakePages(), error = new Error('native foreground failed');
  let attempts = 0;
  f.pages[0].bringToFront = async () => { attempts++; throw error; };
  const bank = preparedReaderTabs(f.pages);
  await assert.rejects(bank.take(), err => err === error);
  assert.equal(attempts, 1);
  assert.deepEqual(f.activations, []);
  assert.throws(() => bank.assertConsumed(), /did not use all/);
});

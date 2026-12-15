import test from 'node:test';
import assert from 'node:assert/strict';
import { namedDialog } from '../e2e/dialog-scenarios.mjs';

function pageFixture(counts, { unscopedCount = 1, error = null } = {}) {
  const calls = [], reads = [];
  const page = {
    locator(selector) { return { selector }; },
    getByRole(role, options) {
      calls.push({ role, options });
      return {
        async count() { reads.push('unscoped'); return unscopedCount; },
        and({ selector }) {
          calls.at(-1).selector = selector;
          return { async count() {
            reads.push(selector);
            if (error) throw error;
            return counts[Math.min(reads.length - 1, counts.length - 1)];
          } };
        }
      };
    }
  };
  return { page, calls, reads };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

test('dialog lookup requires the requested element, exact accessible name and dialog role', async () => {
  const f = pageFixture([1]);
  await namedDialog(f.page, '#feedback-dialog', 'Send Feedback');
  assert.deepEqual(f.calls, [{ role: 'dialog', options: { name: 'Send Feedback', exact: true },
    selector: '#feedback-dialog' }]);
  assert.deepEqual(f.reads, ['#feedback-dialog']);
});

test('an open dialog can become role-visible within the existing 15-second polling budget', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const f = pageFixture([0, 1]);
  const pending = namedDialog(f.page, '#feedback-dialog', 'Send Feedback');
  await flush();
  assert.equal(f.reads.length, 1);
  t.mock.timers.tick(50);
  await pending;
  assert.equal(f.reads.length, 2);
});

for (const [label, count] of [['missing role or wrong name', 0], ['duplicate matching dialogs', 2]]) {
  test(`${label} still fails at the original deadline`, async t => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
    const f = pageFixture([count]);
    const pending = assert.rejects(namedDialog(f.page, '#feedback-dialog', 'Send Feedback'),
      /Expected exactly one visible dialog #feedback-dialog with accessible name "Send Feedback"/);
    await flush();
    t.mock.timers.tick(15_000);
    await pending;
    assert.deepEqual(f.reads, ['#feedback-dialog']);
  });
}

test('another correctly named dialog cannot satisfy the requested selector', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const f = pageFixture([0], { unscopedCount: 1 });
  const pending = assert.rejects(namedDialog(f.page, '#feedback-dialog', 'Send Feedback'),
    /Expected exactly one visible dialog #feedback-dialog/);
  await flush();
  t.mock.timers.tick(15_000);
  await pending;
  assert.deepEqual(f.reads, ['#feedback-dialog']);
});

for (const name of ['', '   ', undefined, null]) {
  test(`an invalid native expected name fails before lookup: ${JSON.stringify(name)}`, async () => {
    const f = pageFixture([1]);
    await assert.rejects(namedDialog(f.page, '#feedback-dialog', name),
      /Native i18n returned an empty expected dialog name for #feedback-dialog/);
    assert.deepEqual(f.calls, []);
    assert.deepEqual(f.reads, []);
  });
}

test('a browser or locator error remains the original failure without another lookup', async () => {
  const error = new Error('page was closed');
  const f = pageFixture([1], { error });
  await assert.rejects(namedDialog(f.page, '#feedback-dialog', 'Send Feedback'), value => value === error);
  assert.equal(f.reads.length, 1);
});

test('the WebDriver adapter retains its strict accessible-name comparison', async () => {
  const selectors = [];
  const page = { async element(selector) {
    selectors.push(selector);
    return { async getAccessibleName() { return 'Send Feedback'; } };
  } };
  await namedDialog(page, '#feedback-dialog', 'Send Feedback');
  await assert.rejects(namedDialog(page, '#feedback-dialog', 'Another name'), { code: 'ERR_ASSERTION' });
  assert.deepEqual(selectors, ['#feedback-dialog', '#feedback-dialog']);
});

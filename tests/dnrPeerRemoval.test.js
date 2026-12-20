import test from 'node:test';
import assert from 'node:assert/strict';
import {OwnedPeers} from '../e2e/dnr-peers-install.mjs';

const record = (name, overrides = {}) => ({
  id: `owned-${name}`, name: `BlockDistraction owned QA peer ${name}`,
  version: '1.0.0', enabled: true, path: `/owned/${name}`, ...overrides
});

function fixture({before = [record('a'), record('b')], after,
  acknowledge = false, reject = null, stillInstalled = false} = {}) {
  const calls = [], journal = [];
  let removed = false, detached = false;
  const cdp = {
    async send(method, params) {
      calls.push({method, params});
      if (method === 'Extensions.getExtensions') return {
        extensions: structuredClone(removed ? (after ?? before.filter(row => row.id !== 'owned-a')) : before)
      };
      assert.equal(method, 'Extensions.uninstall');
      assert.deepEqual(params, {id: 'owned-a'});
      if (reject) throw reject;
      removed = !stillInstalled;
      if (acknowledge) return {};
      // Native registry removal can precede the data-cleanup completion reply.
      // This response deliberately never settles; it must not gate acceptance.
      return new Promise(() => {});
    },
    async detach() { detached = true; }
  };
  const peers = new OwnedPeers({id: 'production'}, {
    root: '/owned', peers: {a: {name: 'a', directory: '/owned/a'}}
  }, journal);
  peers.cdp = cdp;
  peers.removalTimeout = 100;
  peers.installed.set('a', {id: 'owned-a', page: {async close() { calls.push({method: 'page.close'}); }}});
  return {peers, calls, journal, get detached() { return detached; }};
}

async function within(operation, ms = 2000) {
  let timer;
  try {
    return await Promise.race([operation, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('native registry removal was blocked by a pending completion reply')), ms);
    })]);
  } finally { clearTimeout(timer); }
}

test('native registry removal completes when its CDP data-cleanup reply stays pending', async t => {
  // This case checks promise ordering, not elapsed time. CPU descheduling in
  // the full suite must not consume its synthetic 100ms registry deadline.
  // Keep real timers and the separate deadline-failure cases intact.
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const f = fixture();
  await within(f.peers.uninstall('a'));
  assert.equal(f.peers.installed.size, 0);
  assert.equal(f.calls.filter(row => row.method === 'Extensions.uninstall').length, 1);
  const proof = f.journal[0].removal;
  assert.equal(proof.responseAtObservation, 'pending');
  assert.deepEqual(proof.before, [record('a'), record('b')]);
  assert.deepEqual(proof.after, [record('b')]);
  await f.peers.close();
  assert.equal(f.detached, true);
});

test('native removal still requires registry absence after an acknowledged CDP reply', async () => {
  const f = fixture({acknowledge: true, stillInstalled: true});
  await assert.rejects(within(f.peers.uninstall('a')), /registry.*still contains|registry absence/);
  assert.equal(f.peers.installed.size, 1);
  assert.deepEqual(f.journal, []);
  assert.equal(f.calls.filter(row => row.method === 'Extensions.uninstall').length, 1);
});

test('native registry removal rejects protocol failure without replaying the command', async () => {
  const failure = new Error('Method not available.');
  const f = fixture({reject: failure});
  await assert.rejects(within(f.peers.uninstall('a')), error => error === failure);
  assert.equal(f.calls.filter(row => row.method === 'Extensions.uninstall').length, 1);
  assert.equal(f.peers.installed.size, 1);
});

for (const [label, before] of [
  ['missing helper', [record('b')]],
  ['foreign source path', [record('a', {path: '/outside/a'}), record('b')]],
  ['wrong version', [record('a', {version: '2.0.0'}), record('b')]],
  ['wrong name', [record('a', {name: 'unowned extension'}), record('b')]],
  ['disabled helper', [record('a', {enabled: false}), record('b')]],
  ['duplicate registry identity', [record('a'), record('a'), record('b')]]
]) test(`native registry ownership rejects ${label} before mutation`, async () => {
  const f = fixture({before, acknowledge: true});
  await assert.rejects(within(f.peers.uninstall('a')));
  assert.equal(f.calls.some(row => row.method === 'Extensions.uninstall'), false);
  assert.equal(f.peers.installed.size, 1);
});

test('native registry removal preserves every other unpacked extension', async () => {
  const f = fixture({after: []});
  await assert.rejects(within(f.peers.uninstall('a')), /other unpacked extensions/);
  assert.deepEqual(f.journal, []);
  assert.equal(f.calls.filter(row => row.method === 'Extensions.uninstall').length, 1);
});

test('an unresponsive native registry has a bounded failure and sends no uninstall', async () => {
  const f = fixture();
  f.peers.cdp.send = async method => {
    assert.equal(method, 'Extensions.getExtensions');
    return new Promise(() => {});
  };
  await assert.rejects(within(f.peers.uninstall('a')), /native peer removal deadline/);
  assert.deepEqual(f.journal, []);
});

test('cleanup does not replay a native uninstall after an unknown outcome', async () => {
  const f = fixture({acknowledge: true, stillInstalled: true});
  await assert.rejects(within(f.peers.uninstall('a')), /registry absence/);
  await assert.rejects(f.peers.close(), /owned peer cleanup/);
  assert.equal(f.calls.filter(row => row.method === 'Extensions.uninstall').length, 1);
  assert.equal(f.detached, true);
});

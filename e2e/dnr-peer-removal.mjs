import assert from 'node:assert/strict';
import path from 'node:path';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Chromium removes the extension from its registry before PostUninstallExtension
// finishes data cleanup and answers Extensions.uninstall. Observe that native
// state directly; a pending cleanup reply must not consume the test timeout.
export async function removeOwnedChromiumPeer(cdp, {id, name, directory, productionId}, timeout = 5000) {
  assert.ok(id && id !== productionId, 'the production extension cannot be removed');
  assert.ok(['a', 'b'].includes(name));
  assert.ok(Number.isFinite(timeout) && timeout > 0);
  const deadline = Date.now() + timeout;
  const proof = {id, directory, method: 'Extensions.uninstall', before: null, after: null,
    phase: 'registry-before', responseAtObservation: null, registryReads: 0};
  let response = 'pending', failure;
  const expired = () => new Error(`native peer removal deadline: registry absence not confirmed for ${name}`);
  const bounded = async action => {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw expired();
    let timer;
    try {
      return await Promise.race([Promise.resolve().then(action), new Promise((_, reject) => {
        timer = setTimeout(() => reject(expired()), remaining);
      })]);
    } finally { clearTimeout(timer); }
  };
  const registry = async () => {
    const result = await bounded(() => cdp.send('Extensions.getExtensions'));
    if (Date.now() >= deadline) throw expired();
    assert.ok(Array.isArray(result.extensions), 'native unpacked-extension registry');
    const rows = result.extensions.map(({id, name, version, enabled, path}) => {
      assert.ok([id, name, version, path].every(value => typeof value === 'string' && value.length));
      assert.equal(typeof enabled, 'boolean');
      return {id, name, version, enabled, path};
    }).sort((a, b) => a.id.localeCompare(b.id));
    assert.equal(new Set(rows.map(row => row.id)).size, rows.length, 'unique native registry identities');
    proof.registryReads++;
    return rows;
  };
  try {
    proof.before = await registry();
    const target = proof.before.find(row => row.id === id);
    assert.ok(target, 'owned helper exists in the native registry before uninstall');
    assert.equal(path.resolve(target.path), path.resolve(directory), 'native helper source ownership');
    assert.equal(target.name, `BlockDistraction owned QA peer ${name}`);
    assert.equal(target.version, '1.0.0');
    assert.equal(target.enabled, true);
    const others = proof.before.filter(row => row.id !== id);
    proof.phase = 'uninstall-dispatched';
    // Send exactly once. Both branches handle settlement, including transport
    // closure after a registry-confirmed removal; there is no dangling rejection
    // and no retry of a mutation with an unknown outcome.
    Promise.resolve().then(() => cdp.send('Extensions.uninstall', {id})).then(
      () => { response = 'succeeded'; },
      error => { response = 'failed'; failure = error; }
    );
    for (;;) {
      if (failure) throw failure;
      proof.after = await registry();
      if (failure) throw failure;
      if (!proof.after.some(row => row.id === id)) {
        assert.deepEqual(proof.after, others, 'other unpacked extensions must remain unchanged');
        proof.phase = 'registry-absence-confirmed';
        proof.responseAtObservation = response;
        return proof;
      }
      if (Date.now() >= deadline) throw expired();
      await sleep(Math.min(50, deadline - Date.now()));
    }
  } catch (error) {
    proof.responseAtObservation = response;
    error.nativePeerRemoval = proof;
    throw error;
  }
}

import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { startNavigationHttpFixture } from './navigation-http-fixture.mjs';
import { expectedVersion } from './target-version.mjs';

export const emptyPeerManifest = () => ({ manifest_version: 3, name: 'Owned QA empty DNR peer',
  version: '1.0.0', permissions: ['declarativeNetRequest'] });
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

export async function createEmptyPeerFixture() {
  const root = await mkdtemp(path.join(tmpdir(), 'bd-chromium-empty-peer-'));
  let http;
  try {
    const directory = path.join(root, 'empty-peer'); await mkdir(directory);
    const manifest = emptyPeerManifest(), bytes = Buffer.from(JSON.stringify(manifest));
    await writeFile(path.join(directory, 'manifest.json'), bytes);
    http = await startNavigationHttpFixture();
    return { root, directory, manifest, sha256: hash(bytes), http, token: randomUUID(), installations: [],
      async close() { try { await http.close(); } finally { await rm(root, { recursive: true, force: true }); } } };
  } catch (error) {
    try { await http?.close(); } finally { await rm(root, { recursive: true, force: true }); }
    throw error;
  }
}

export async function readOwnedRegistry(e, definitions) {
  const page = await e.newPage('chrome://extensions/');
  try {
    return await page.evaluate(async definitions => {
      const records = await chrome.developerPrivate.getExtensionsInfo({ includeDisabled: true, includeTerminated: true });
      return definitions.map(definition => {
        const matches = records.filter(record => record.id === definition.id && record.path === definition.path);
        if (matches.length !== 1) throw new Error('Expected exactly one owned registered extension');
        const { id, path, version, location, state } = matches[0];
        return { id, path, version, location, state };
      });
    }, definitions);
  } finally { await page.close(); }
}

// Read only after the owned browser has exited. No profile edits, cache writes
// or guessed substitute cache formats are used to manufacture a warm restart.
export async function readPersistedDynamicRules(profile, id) {
  assert.match(id, /^[a-p]{32}$/);
  const files = [];
  for (const filename of ['rules.json', 'rules.fbs']) {
    const name = `Default/DNR Extension Rules/${id}/${filename}`;
    const bytes = await readFile(path.join(profile, name));
    files.push({ name, bytes: bytes.length, sha256: hash(bytes) });
    if (filename === 'rules.json') files.at(-1).rules = JSON.parse(bytes.toString('utf8'));
  }
  return files;
}

export function requireEmptyPeerEvidence(e) {
  assert.equal(e.version, expectedVersion);
  for (const id of [e.mainId, e.helper.id]) assert.match(id, /^[a-p]{32}$/);
  assert.notEqual(e.mainId, e.helper.id);
  assert.deepEqual(e.helper.manifest, emptyPeerManifest());
  assert.equal(e.helper.sha256Before, e.helper.sha256After);
  assert.match(e.helper.sha256Before, /^[0-9a-f]{64}$/);
  assert.equal(e.installations.length, 2, 'helper first, production second, neither reinstalled');
  assert.deepEqual(e.installations.map(row => row.id), [e.helper.id, e.mainId]);
  for (const row of e.installations) {
    assert.equal(row.method, 'chrome://extensions native Load unpacked dialog');
    assert.equal(row.location, 'UNPACKED'); assert.equal(row.state, 'ENABLED');
  }
  for (const registry of [e.registryBefore, e.registryAfter]) {
    assert.equal(registry.length, 2);
    for (const [i, row] of registry.entries()) {
      assert.equal(row.id, e.installations[i].id); assert.equal(row.path, e.installations[i].path);
      assert.equal(row.location, 'UNPACKED'); assert.equal(row.state, 'ENABLED');
      assert.equal(row.version, i === 0 ? '1.0.0' : expectedVersion);
    }
  }
  for (const pid of [e.beforePid, e.afterPid]) assert.ok(Number.isSafeInteger(pid) && pid > 0);
  assert.notEqual(e.beforePid, e.afterPid, 'full browser process restart');
  assert.equal(e.exit.exitCode, 0); assert.equal(e.exit.signalCode, null);
  for (const filename of ['rules.json', 'rules.fbs']) {
    const rows = e.persistedRules.filter(file => file.name === `Default/DNR Extension Rules/${e.mainId}/${filename}`);
    assert.equal(rows.length, 1); assert.ok(rows[0].bytes > 0); assert.match(rows[0].sha256, /^[0-9a-f]{64}$/);
    if (filename === 'rules.json') assert.ok(rows[0].rules.some(rule => rule.id === 1291));
  }
  assert.equal(e.markerAfter.local, e.token);
  assert.deepEqual({ session: e.markerAfter.session, global: e.markerAfter.global }, { session: null, global: null });
  assert.equal(e.api.success, true);
  assert.ok(e.api.rules.some(rule => rule.id === 1291));
  for (const nav of [e.warmNavigation, e.firstNavigation, e.editedNavigation]) {
    assert.equal(nav.originHits, 0);
    const url = new URL(nav.url);
    assert.equal(url.protocol, 'chrome-extension:'); assert.equal(url.hostname, e.mainId);
    assert.equal(url.pathname, '/blocked.html'); assert.equal(url.searchParams.get('reason'), 'always');
  }
  assert.deepEqual(e.beforeUsage, e.afterUsage, 'every inactive millisecond survives restart and edit');
  assert.deepEqual(e.beforeUsage.usageSeconds, { '1299:general': 123, '1298:general': 43, '1297:general': 60 });
  assert.deepEqual(e.beforeUsage.usageRemaindersMs, { '1299:general': 417, '1298:general': 991 });
  assert.equal(e.beforeUsage.lastSample, null);
  assert.equal(e.edit.success, true);
  assert.equal(e.oldDestination.status, 200); assert.equal(e.oldDestination.heading, 'BD navigation fixture');
}

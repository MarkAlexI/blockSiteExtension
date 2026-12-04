import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, writeFile, rm, readdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createEmptyPeerFixture, emptyPeerManifest, readPersistedDynamicRules, requireEmptyPeerEvidence } from '../e2e/dnr-empty-peer-fixture.mjs';
import { expectedVersion } from '../e2e/target-version.mjs';

function model() {
  const mainId = 'a'.repeat(32), helperId = 'b'.repeat(32);
  const installations = [helperId, mainId].map((id, i) => ({ id, path: `/owned/${i}`, version: i ? expectedVersion : '1.0.0',
    method: 'chrome://extensions native Load unpacked dialog', location: 'UNPACKED', state: 'ENABLED' }));
  const usage = { date: '2026-12-04', version: 2, lastSample: null,
    usageSeconds: { '1299:general': 123, '1298:general': 43, '1297:general': 60 },
    usageRemaindersMs: { '1299:general': 417, '1298:general': 991 } };
  const navigation = () => ({ originHits: 0, url: `chrome-extension://${mainId}/blocked.html?reason=always` });
  return { version: expectedVersion, token: 'owned-marker', mainId,
    helper: { id: helperId, manifest: emptyPeerManifest(), sha256Before: '1'.repeat(64), sha256After: '1'.repeat(64) },
    installations, registryBefore: structuredClone(installations), registryAfter: structuredClone(installations),
    beforePid: 101, afterPid: 202, exit: { exitCode: 0, signalCode: null },
    persistedRules: ['rules.json', 'rules.fbs'].map(filename => ({
      name: `Default/DNR Extension Rules/${mainId}/${filename}`, bytes: 128, sha256: '2'.repeat(64), rules: [{ id: 1291 }] })),
    markerAfter: { local: 'owned-marker', session: null, global: null }, api: { success: true, rules: [{ id: 1291 }] },
    warmNavigation: navigation(), firstNavigation: navigation(), editedNavigation: navigation(),
    beforeUsage: usage, afterUsage: structuredClone(usage), edit: { success: true },
    oldDestination: { status: 200, heading: 'BD navigation fixture' } };
}

test('empty-peer oracle accepts a persistent two-extension full-process restart', () => requireEmptyPeerEvidence(model()));
const mutations = {
  'same process': e => e.afterPid = e.beforePid,
  'missing browser identity': e => delete e.beforePid,
  'helper and production collision': e => e.helper.id = e.mainId,
  'temporary CLI helper': e => e.installations[0].location = 'COMMAND_LINE',
  'helper installed second': e => e.installations.reverse(),
  'reinstalled helper': e => e.installations.push(e.installations[0]),
  'CDP substitute installation': e => e.installations[0].method = 'Extensions.loadUnpacked',
  'changed native registry ID': e => e.registryAfter[0].id = 'c'.repeat(32),
  'changed native registry path': e => e.registryAfter[0].path = '/foreign',
  'disabled production': e => e.registryAfter[1].state = 'DISABLED',
  'missing helper registration': e => e.registryAfter.shift(),
  'changed helper manifest': e => e.helper.sha256After = '3'.repeat(64),
  'helper acquired a worker': e => e.helper.manifest.background = { service_worker: 'worker.js' },
  'helper acquired a ruleset': e => e.helper.manifest.declarative_net_request = { rule_resources: [] },
  'missing persisted DNR': e => e.persistedRules = [],
  'wrong rules owner': e => e.persistedRules[0].name = e.persistedRules[0].name.replace(e.mainId, e.helper.id),
  'empty compiled ruleset': e => e.persistedRules[1].bytes = 0,
  'missing persisted native rule': e => e.persistedRules[0].rules = [],
  'unclean process exit': e => e.exit.signalCode = 'SIGTERM',
  'lost durable marker': e => e.markerAfter.local = null,
  'retained browser session': e => e.markerAfter.session = e.token,
  'retained worker global': e => e.markerAfter.global = e.token,
  'DNR API rejection': e => e.api.success = false,
  'missing native rule': e => e.api.rules = [],
  'warm request reached origin': e => e.warmNavigation.originHits = 1,
  'cold request reached origin': e => e.firstNavigation.originHits = 1,
  'foreign blocked page': e => e.firstNavigation.url = 'https://foreign.test/blocked.html?reason=always',
  'wrong extension blocked page': e => e.firstNavigation.url = `chrome-extension://${e.helper.id}/blocked.html?reason=always`,
  'lost blocked reason': e => e.firstNavigation.url = `chrome-extension://${e.mainId}/blocked.html`,
  'one millisecond lost': e => e.afterUsage.usageRemaindersMs['1299:general']--,
  'wrong baseline budget': e => { e.beforeUsage.usageSeconds['1297:general']--; e.afterUsage = structuredClone(e.beforeUsage); },
  'unexpected accounting owner': e => { e.beforeUsage.lastSample = {}; e.afterUsage.lastSample = {}; },
  'rejected edit': e => e.edit.success = false,
  'edited request reached origin': e => e.editedNavigation.originHits = 1,
  'previous target still blocked': e => e.oldDestination.status = 403,
  'wrong released document': e => e.oldDestination.heading = 'blocked'
};
for (const [name, mutate] of Object.entries(mutations)) test(`empty-peer oracle rejects ${name}`, () => {
  const e = model(); mutate(e); assert.throws(() => requireEmptyPeerEvidence(e));
});

test('empty peer contains exactly one manifest and no rules, worker or host access', async () => {
  const f = await createEmptyPeerFixture();
  try {
    assert.deepEqual(await readdir(f.directory), ['manifest.json']);
    assert.deepEqual(JSON.parse(await readFile(path.join(f.directory, 'manifest.json'))), emptyPeerManifest());
    assert.equal(createHash('sha256').update(await readFile(path.join(f.directory, 'manifest.json'))).digest('hex'), f.sha256);
    assert.deepEqual(Object.keys(f.manifest).sort(), ['manifest_version', 'name', 'permissions', 'version']);
  } finally { await f.close(); }
  await assert.rejects(stat(f.root), { code: 'ENOENT' });
});

test('persisted-rule reader preserves owned raw JSON and compiled hashes and rejects missing files or another path', async () => {
  const profile = await mkdtemp(path.join(tmpdir(), 'bd-empty-peer-unit-')), id = 'a'.repeat(32);
  try {
    await assert.rejects(readPersistedDynamicRules(profile, '../foreign'), /match/);
    await assert.rejects(readPersistedDynamicRules(profile, id), { code: 'ENOENT' });
    const directory = path.join(profile, 'Default', 'DNR Extension Rules', id); await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, 'rules.json'), JSON.stringify([{ id: 1291 }]));
    await writeFile(path.join(directory, 'rules.fbs'), Buffer.from([0, 1, 2, 3]));
    const files = await readPersistedDynamicRules(profile, id);
    assert.deepEqual(files[0].rules, [{ id: 1291 }]); assert.equal(files[1].bytes, 4);
    assert.equal(files[1].sha256, createHash('sha256').update(Buffer.from([0, 1, 2, 3])).digest('hex'));
    await writeFile(path.join(directory, 'rules.json'), 'invalid');
    await assert.rejects(readPersistedDynamicRules(profile, id), SyntaxError);
  } finally { await rm(profile, { recursive: true, force: true }); }
});

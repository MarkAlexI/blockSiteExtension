import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'node:http';
import vm from 'node:vm';
import { startFrameRequestFixture } from '../e2e/frame-request-fixture.mjs';
import { installFrameRequestObserver, readFrameRequestObserver } from '../e2e/frame-request-observer.mjs';
import { readNativeFrameProcesses, requireIsolatedFrameTree } from '../e2e/frame-process-evidence.mjs';

function model() {
  const roles = ['main', 'middle', 'leaf'];
  const urls = roles.map((role, i) => `http://127.0.0.${i + 1}:24680/h06/owned/${role}#${role}%2Ffragment`);
  const frames = roles.map((role, i) => ({ role, url: urls[i], top: i === 0, children: i < 2 ? [urls[i + 1]] : [] }));
  const native = i => ({ processId: 101 + i, routingId: 201 + i, type: 0,
    lastCommittedUrl: urls[i], siteInstance: { id: 301 + i, locked: true,
      siteUrl: new URL(urls[i]).origin, processLockUrl: null }, subframes: i < 2 ? [native(i + 1)] : [] });
  return { tree: { processIdKind: 'RenderProcessHost.GetDeprecatedID', isolationMode: 'Site Per Process', root: native(0) }, snapshot: { frames } };
}

test('process oracle accepts independent DOM order and native site-URL shorthand from Chromium WebUI', () => {
  const { tree, snapshot } = model(); snapshot.frames.reverse(); requireIsolatedFrameTree(tree, snapshot);
});
test('process oracle accepts an explicit matching native process lock URL', () => {
  const { tree, snapshot } = model(); tree.root.siteInstance.processLockUrl = tree.root.siteInstance.siteUrl;
  requireIsolatedFrameTree(tree, snapshot);
});
const mutations = {
  'OS PID mislabeled as a native host ID': e => e.tree.processIdKind = 'osPid',
  'shared parent and child process': e => e.tree.root.subframes[0].processId = e.tree.root.processId,
  'shared parent and leaf process': e => e.tree.root.subframes[0].subframes[0].processId = e.tree.root.processId,
  'missing process identity': e => delete e.tree.root.subframes[0].processId,
  'string process identity': e => e.tree.root.processId = '101',
  'invalid routing identity': e => e.tree.root.routingId = -1,
  'BFCache document': e => e.tree.root.subframes[0].type = 1,
  'prerender document': e => e.tree.root.subframes[0].type = 2,
  'missing native frame': e => e.tree.root.subframes[0].subframes = [],
  'duplicate native frame': e => e.tree.root.subframes.push(structuredClone(e.tree.root.subframes[0])),
  'wrong nested parent': e => { const leaf = e.tree.root.subframes[0].subframes.pop(); e.tree.root.subframes.push(leaf); },
  'lost exact fragment': e => e.tree.root.lastCommittedUrl = e.tree.root.lastCommittedUrl.split('#')[0],
  'foreign document': e => e.tree.root.lastCommittedUrl = 'https://foreign.test/',
  'unlocked native process': e => e.tree.root.siteInstance.locked = false,
  'foreign process lock': e => e.tree.root.siteInstance.processLockUrl = 'https://foreign.test/',
  'missing native site information': e => e.tree.root.siteInstance.siteUrl = null,
  'same-site child': e => {
    const child = e.tree.root.subframes[0], url = child.lastCommittedUrl.replace('127.0.0.2', '127.0.0.1');
    child.lastCommittedUrl = url; child.siteInstance.siteUrl = new URL(url).origin;
    e.snapshot.frames[1].url = url; e.snapshot.frames[0].children = [url];
  }
};
for (const [name, mutate] of Object.entries(mutations)) test(`process oracle rejects ${name}`, () => {
  const e = model(); mutate(e); assert.throws(() => requireIsolatedFrameTree(e.tree, e.snapshot));
});

test('cross-site frame fixture serves three independent owned loopback IPs and refuses external hosts', async () => {
  await assert.rejects(startFrameRequestFixture({ hosts: { middle: 'example.com' } }), /owned loopback/);
  const f = await startFrameRequestFixture({ hosts: { main: '127.0.0.1', middle: '127.0.0.2', leaf: '127.0.0.3' } });
  try {
    assert.equal(new Set(Object.values(f.origins).map(url => new URL(url).hostname)).size, 3);
    const entry = f.createCase('owned-network', 'main');
    for (const [role, url] of Object.entries(entry.urls)) {
      const result = await new Promise((resolve, reject) => {
        const request = get(url, { agent: false }, response => {
          let body = ''; response.on('data', chunk => { body += chunk; });
          response.on('end', () => resolve({ status: response.statusCode, body }));
        }); request.once('error', reject);
      });
      assert.equal(result.status, 200); assert.ok(result.body.includes(`data-frame-role="${role}"`));
    }
    assert.equal(f.requests.length, 3);
  } finally { await f.close(); }
});

test('cross-site raw request observer retains full native frame IDs, exact owned filters and registration roundtrip', async () => {
  let listener, filter, roundtrip = false;
  const chrome = { runtime: { async getPlatformInfo() { roundtrip = true; } }, webRequest: { onBeforeRequest: {
    addListener(fn, value) { listener = fn; filter = value; }, hasListener(fn) { return listener === fn; }
  } } };
  const context = vm.createContext({ chrome, URL, structuredClone, Date }), urls = model().snapshot.frames.map(f => f.url);
  assert.equal(await vm.runInContext(`(${installFrameRequestObserver.toString()})(${JSON.stringify(urls)})`, context), true);
  assert.equal(roundtrip, true);
  assert.deepEqual(structuredClone(filter), { urls: ['http://127.0.0.1/*', 'http://127.0.0.2/*', 'http://127.0.0.3/*'] });
  for (const [i, url] of urls.entries()) listener({ url: url.split('#')[0], frameId: 25769803777 + i, parentFrameId: 25769803776 + i });
  const observed = vm.runInContext(`(${readFrameRequestObserver.toString()})()`, context);
  assert.equal(observed.events.length, 3); assert.equal(observed.events[2].frameId, 25769803779);
});

function remoteFor(infos) {
  const calls = [];
  return { calls, remote: {
    async getAllWebContentsInfo() { calls.push('trees'); return { infos }; },
    async getIsolationMode() { calls.push('mode'); return { mode: 'Site Per Process' }; },
    $: { close() { calls.push('close'); } }
  } };
}

test('collector selects exact string URL from the actual WebUI URL typemap and preserves raw process data', async () => {
  const { tree, snapshot } = model(), url = snapshot.frames[0].url;
  const unrelated = structuredClone(tree.root); unrelated.lastCommittedUrl = 'http://127.0.0.1/unrelated';
  const empty = structuredClone(tree.root); empty.lastCommittedUrl = null;
  const { remote, calls } = remoteFor([{ rootFrame: unrelated }, { rootFrame: empty }, { rootFrame: tree.root }]);
  const result = await readNativeFrameProcesses(url, async () => remote);
  assert.deepEqual(result, tree); assert.equal(result.root, tree.root, 'no URL or native identity rewriting');
  assert.deepEqual(calls, ['trees', 'mode', 'close']);
  requireIsolatedFrameTree(result, snapshot);
});

test('collector rejects absent or ambiguous exact committed documents and closes its native receiver', async () => {
  const { tree, snapshot } = model(), url = snapshot.frames[0].url;
  for (const [infos, count] of [[[], 0], [[{ rootFrame: tree.root }, { rootFrame: tree.root }], 2]]) {
    const { remote, calls } = remoteFor(infos);
    await assert.rejects(readNativeFrameProcesses(url, async () => remote), new RegExp(`native frame tree: ${count}`));
    assert.deepEqual(calls, ['trees', 'close']);
  }
});

test('collector does not select a sibling document or drop an encoded URL fragment', async () => {
  const { tree, snapshot } = model(), url = snapshot.frames[0].url;
  for (const altered of [url.split('#')[0], url.replace('%2F', '/'), url.replace('/main#', '/other#')]) {
    const root = structuredClone(tree.root); root.lastCommittedUrl = altered;
    const { remote } = remoteFor([{ rootFrame: root }]);
    await assert.rejects(readNativeFrameProcesses(url, async () => remote), /native frame tree: 0/);
  }
});

test('oracle rejects obsolete object-shaped URLs and locks instead of accepting a mock-only wire contract', () => {
  for (const mutate of [e => { e.tree.root.lastCommittedUrl = { url: e.tree.root.lastCommittedUrl }; },
    e => { e.tree.root.siteInstance.siteUrl = { url: e.tree.root.siteInstance.siteUrl }; },
    e => { e.tree.root.subframes[0].lastCommittedUrl = { url: e.tree.root.subframes[0].lastCommittedUrl }; }]) {
    const e = model(); mutate(e); assert.throws(() => requireIsolatedFrameTree(e.tree, e.snapshot));
  }
});

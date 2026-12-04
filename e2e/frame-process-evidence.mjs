import assert from 'node:assert/strict';
import { requireFrameRequestEvidence } from './frame-request-evidence.mjs';

// Read-only browser WebUI data, independent of extension frame IDs and DOM.
// processId is a native RenderProcessHost ID, not an operating-system PID.
export async function readNativeFrameProcesses(url, connect = async () => {
  const { ProcessInternalsHandler } = await import('chrome://process-internals/process_internals.mojom-webui.js');
  return ProcessInternalsHandler.getRemote();
}) {
  const remote = await connect();
  try {
    const { infos } = await remote.getAllWebContentsInfo();
    // url/mojom/BUILD.gn maps url.mojom.Url through UrlConverter to string
    // in WebUI bindings, even though its underlying Mojo struct has .url.
    const matches = infos.filter(info => info.rootFrame.lastCommittedUrl === url);
    if (matches.length !== 1) throw new Error(`Expected one owned native frame tree: ${matches.length}`);
    const { mode } = await remote.getIsolationMode();
    return { processIdKind: 'RenderProcessHost.GetDeprecatedID', isolationMode: mode, root: matches[0].rootFrame };
  } finally { remote.$.close(); }
}

export function requireIsolatedFrameTree(tree, snapshot) {
  assert.equal(tree.processIdKind, 'RenderProcessHost.GetDeprecatedID');
  const frames = [], visit = frame => { frames.push(frame); for (const child of frame.subframes) visit(child); };
  visit(tree.root);
  assert.equal(frames.length, snapshot.frames.length);
  assert.equal(new Set(frames.map(frame => frame.processId)).size, frames.length,
    'each cross-site document must actually run in a separate RenderProcessHost');
  const byUrl = new Map(frames.map(frame => [frame.lastCommittedUrl, frame]));
  assert.equal(byUrl.size, frames.length);
  for (const frame of snapshot.frames) {
    const native = byUrl.get(frame.url);
    assert.ok(native, 'exact committed document URL and fragment');
    assert.equal(native.type, 0, 'active frame, not a BFCache or prerender entry');
    for (const key of ['processId', 'routingId']) assert.ok(Number.isSafeInteger(native[key]) && native[key] > 0, key);
    assert.equal(native.siteInstance.locked, true, 'native renderer process is locked to its site');
    const site = native.siteInstance.processLockUrl || native.siteInstance.siteUrl;
    assert.equal(typeof site, 'string', 'WebUI site URLs use the same string typemap');
    assert.equal(new URL(site).hostname, new URL(frame.url).hostname);
    assert.deepEqual(native.subframes.map(child => child.lastCommittedUrl).sort(), [...frame.children].sort(),
      'native process tree agrees with independent DOM nesting');
    if (frame.top) assert.equal(native, tree.root);
    for (const child of native.subframes) {
      assert.notEqual(new URL(child.lastCommittedUrl).hostname, new URL(frame.url).hostname);
    }
  }
}

export function requireFrameProcessEvidence(evidence) {
  requireFrameRequestEvidence(evidence);
  for (const item of evidence.cases) if (item.snapshot) requireIsolatedFrameTree(item.processTree, item.snapshot);
  requireIsolatedFrameTree(evidence.protectedParentProcessAfter, evidence.protectedParentAfter);
  const before = evidence.cases.find(item => item.entry.label === 'embedded-protected').processTree;
  assert.deepEqual(evidence.protectedParentProcessAfter.root, before.root,
    'top-level controls preserve the existing parent/child native frames and processes');
}

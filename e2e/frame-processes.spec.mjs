import assert from 'node:assert/strict';
import { test, expect } from './fixtures.mjs';
import { runFrameRequestScenario } from './frame-request-scenarios.mjs';
import { readNativeFrameProcesses, requireFrameProcessEvidence } from './frame-process-evidence.mjs';

test('130: cross-process nested frames preserve native request parents, main-frame blocking and exact budgets',
  { tag: ['@native-visibility', '@native-frame-requests', '@native-frame-processes'] }, async ({ extension: e }) => {
    let inspector;
    try {
      await runFrameRequestScenario(e, {
        requireEvidence: requireFrameProcessEvidence,
        async readProcessTree(url) {
          assert.equal(e.context.pages().filter(page => page.url() === url).length, 1, 'owned document remains live');
          if (!inspector) {
            inspector = await e.newPage('chrome://process-internals/');
            // This WebUI owns one native Mojo receiver. Let its initial final
            // getAllWebContentsInfo response render before binding our reader.
            // Reading new raw trees never refreshes or changes the tested page.
            await expect.poll(() => inspector.locator('#profile-process-count').textContent()).toMatch(/^[1-9]\d*$/);
          }
          return inspector.evaluate(readNativeFrameProcesses, url);
        }
      });
    } finally { if (inspector && !inspector.isClosed()) await inspector.close(); }
  });

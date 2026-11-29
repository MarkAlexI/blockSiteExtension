import assert from 'node:assert/strict';

// Target.closeTarget is Chrome's documented worker-termination test method.
// It destroys only this extension worker, preserving browser, tabs and session.
export async function navigationRestartBackend(e, observer) {
  for (const page of e.context.pages()) if (page !== observer) await page.close();
  e.options = [];
  const browser = e.nativeBrowser || e.context.browser();
  const command = await browser.newBrowserCDPSession();
  const workerUrl = `chrome-extension://${e.id}/${e.manifest.background.service_worker}`;
  const { pid } = await e.nativeOwner.diagnostics();
  const read = async ({ inspectRealm = false } = {}) => {
    const { targetInfos } = await command.send('Target.getTargets');
    const workers = targetInfos.filter(target => target.type === 'service_worker' && target.url === workerUrl);
    assert.ok(workers.length <= 1, 'one native extension worker');
    const state = { at: Date.now(), state: workers.length ? 'running' : 'stopped',
      targetId: workers[0]?.targetId ?? null, contextId: null, processId: pid, profile: e.profile };
    // Native target discovery alone is safe before the held HTTP response.
    // Chromium can reuse a DevTools target across different worker lifetimes;
    // only inspect a live JS global before stop or AFTER cold navigation wins.
    if (!inspectRealm || state.state === 'stopped') return state;
    const worker = e.context.serviceWorkers().find(worker => worker.url() === workerUrl);
    assert.ok(worker, 'running native extension worker is available for realm inspection');
    const realm = await worker.evaluate(() => ({
      id: globalThis.__bdNavigationRestartRealmId ??= crypto.randomUUID(),
      timeOrigin: performance.timeOrigin
    }));
    assert.ok(typeof realm.id === 'string' && realm.id.length > 0, 'worker-global realm identity');
    assert.ok(Number.isFinite(realm.timeOrigin), 'native worker time origin');
    return { ...state, contextId: realm.id, timeOrigin: realm.timeOrigin };
  };
  return { method: 'native CDP Target.closeTarget (only the extension service worker)', read,
    async stop() {
      const before = await read(); assert.equal(before.state, 'running');
      const result = await command.send('Target.closeTarget', { targetId: before.targetId });
      assert.equal(result.success, true);
      const deadline = Date.now() + 15000;
      do {
        const value = await read();
        if (value.state === 'stopped') return value;
        await new Promise(resolve => setTimeout(resolve, 100));
      } while (Date.now() < deadline);
      assert.fail('Native extension worker did not stop');
    },
    async finish() {
      // Reacquire only AFTER native navigation has demonstrated cold recovery.
      // Cleanup can then inspect the real replacement worker, not a dead handle.
      const worker = e.context.serviceWorkers().find(worker => worker.url() === workerUrl);
      if (worker) e.worker = worker;
    },
    async close() { await command.detach(); }
  };
}

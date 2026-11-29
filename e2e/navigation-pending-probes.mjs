// Wrappers hold native result delivery. They never invent tab fields, message
// replies/errors, navigation events, storage values or clocks.
export function installPendingAuthorizationProbe(view, { namespace }) {
  const api = view[namespace], probe = view.__bdPendingAuthorization = {
    original: api.tabs.get, claimed: false, captured: false, requests: [], loading: []
  };
  probe.message = (message, sender) => {
    if (message.type === 'record_redirect') probe.requests.push({ message, tabId: sender.tab?.id, url: sender.url });
  };
  probe.updated = (tabId, change, tab) => {
    if (change.status === 'loading') probe.loading.push({ at: Date.now(), tabId, url: tab.url, pendingUrl: tab.pendingUrl });
  };
  api.runtime.onMessage.addListener(probe.message); api.tabs.onUpdated.addListener(probe.updated);
  api.tabs.get = async function(...args) {
    const hold = !probe.claimed && new view.Error().stack.includes('redirectAuthorization.js');
    if (hold) probe.claimed = true;
    const result = await probe.original.apply(this, args);
    if (hold) { probe.native = result; probe.captured = true;
      await new view.Promise(resolve => { probe.release = resolve; }); probe.returned = true; }
    return result;
  };
}

export function readPendingAuthorizationProbe(view) {
  const p = view.__bdPendingAuthorization;
  return { captured: p.captured, returned: p.returned, native: p.native, requests: p.requests, loading: p.loading };
}

export function removePendingAuthorizationProbe(view, { namespace }) {
  const p = view.__bdPendingAuthorization; if (!p) return;
  p.release?.(); const api = view[namespace]; api.tabs.get = p.original;
  api.runtime.onMessage.removeListener(p.message); api.tabs.onUpdated.removeListener(p.updated);
  delete view.__bdPendingAuthorization;
}

export function installPendingPageProbe({ namespace, message, holdFinalRead, channel }) {
  const api = globalThis[namespace], p = globalThis.__bdPendingPage = {
    href: location.href, timeOrigin: performance.timeOrigin, beforeUnload: 0, pagehide: 0, reads: []
  };
  p.snapshot = () => ({ href: location.href, timeOrigin: performance.timeOrigin, originalHref: p.href,
    beforeUnload: p.beforeUnload, pagehide: p.pagehide, entered: p.entered === true,
    returned: p.returned === true, reads: p.reads, reply: p.reply, error: p.error });
  // Set up the relay before navigation. CDP evaluation in this document can
  // wait for the very HTTP response the test deliberately keeps unfinished.
  p.channel = new BroadcastChannel(channel);
  p.publish = () => { if (!p.closed) p.channel.postMessage(p.snapshot()); };
  p.channel.onmessage = ({ data }) => {
    if (data === 'release-final-read') p.release?.();
    if (data === 'close') { p.closed = true; p.release?.(); api.tabs.getCurrent = p.original; p.channel.close(); }
  };
  window.addEventListener('beforeunload', () => { p.beforeUnload++; p.publish(); });
  window.addEventListener('pagehide', () => { p.pagehide++; p.publish(); });
  p.original = api.tabs.getCurrent;
  api.tabs.getCurrent = async function(...args) {
    p.entered = true;
    p.publish();
    if (holdFinalRead) await new Promise(resolve => { p.release = resolve; });
    const result = await p.original.apply(this, args);
    p.reads.push(result); p.returned = true; p.publish(); return result;
  };
  // A second actual request with the same document token cannot add another
  // redirect. It also exposes the real channel failure after native stop.
  api.runtime.sendMessage(message).then(reply => { p.reply = reply; p.publish(); },
    error => { p.error = String(error); p.publish(); });
  p.publish();
}

export function readPendingPageProbe() {
  const p = globalThis.__bdPendingPage;
  if (!p) throw new Error(`Old redirect document was replaced before HTTP release: ${location.href}`);
  return p.snapshot();
}

export function installPendingPageRelay(channel) {
  if (globalThis.__bdPendingPageRelay) throw new Error('Pending page relay already installed');
  const relay = globalThis.__bdPendingPageRelay = { channel: new BroadcastChannel(channel), latest: null };
  relay.channel.onmessage = ({ data }) => { relay.latest = data; };
}

export function readPendingPageRelay() { return globalThis.__bdPendingPageRelay.latest; }

export function releasePendingPageRelay() { globalThis.__bdPendingPageRelay.channel.postMessage('release-final-read'); }

export function closePendingPageRelay() {
  const relay = globalThis.__bdPendingPageRelay; if (!relay) return;
  relay.channel.postMessage('close'); relay.channel.close(); delete globalThis.__bdPendingPageRelay;
}

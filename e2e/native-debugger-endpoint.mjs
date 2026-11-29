const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

export function ownedBrowserDebuggerUrl(value, endpoint) {
  try {
    const owner = new URL(endpoint), url = new URL(value);
    if (owner.protocol !== 'http:' || owner.hostname !== '127.0.0.1' || !owner.port ||
        url.protocol !== 'ws:' || url.host !== owner.host || url.username || url.password ||
        url.search || url.hash || !/^\/devtools\/browser\/[0-9a-f-]+$/i.test(url.pathname)) return null;
    return url.href;
  } catch { return null; }
}

// Chromium writes this line from its DevTools server thread. HTTP discovery
// needs the UI thread too and can remain unavailable during a cold startup.
export function createNativeDebuggerObserver({ endpoint, deadline, now = Date.now }) {
  let buffered = '', current = null, resolve;
  const rejected = [], ready = new Promise(done => { resolve = done; });
  const line = text => {
    const match = /^DevTools listening on (\S+)\r?$/.exec(text);
    if (!match) return;
    const at = now(), url = ownedBrowserDebuggerUrl(match[1], endpoint);
    if (!url || at >= deadline) {
      if (rejected.length < 10) rejected.push({ at, reason: url ? 'after-deadline' : 'not-owned-browser-endpoint' });
      return;
    }
    if (!current) { current = { url, at, method: 'stderr' }; resolve(current); }
  };
  return { ready, rejected,
    get current() { return current; },
    push(chunk) {
      buffered += chunk.toString();
      let newline;
      while ((newline = buffered.indexOf('\n')) !== -1) {
        line(buffered.slice(0, newline)); buffered = buffered.slice(newline + 1);
      }
      buffered = buffered.slice(-16000);
    },
    finish() { if (buffered) line(buffered); buffered = ''; }
  };
}

export async function waitForNativeDebugger({ endpoint, startedAt, observer, discovery,
  timeout = 15000, now = Date.now, sleep = pause,
  getFailure = () => null, getExit = () => ({ exitCode: null, signalCode: null }), getStderr = () => '' }) {
  const deadline = startedAt + timeout;
  const running = () => {
    const failure = getFailure(); if (failure) throw failure;
    const state = getExit();
    if (state.exitCode !== null || state.signalCode !== null) throw new Error(`Native Chromium exited before CDP: ${getStderr()}`);
  };
  while (now() < deadline) {
    running();
    if (observer.current) return observer.current;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new DOMException('Native debugger HTTP discovery timed out', 'TimeoutError')),
      Math.max(1, Math.min(1000, deadline - now())));
    let cancelled = false;
    discovery.attempts++;
    try {
      const http = (async () => {
        try {
          const response = await fetch(`${endpoint}/json/version`, { signal: controller.signal });
          const version = await response.json();
          const url = ownedBrowserDebuggerUrl(version.webSocketDebuggerUrl, endpoint), at = now();
          discovery.last = { status: response.status, hasDebuggerUrl: Boolean(version.webSocketDebuggerUrl), ownedDebuggerUrl: Boolean(url) };
          return response.ok && url && at < deadline ? { url, at, method: 'http' } : null;
        } catch (error) {
          if (!cancelled) discovery.last = { error: String(error), code: error.cause?.code ?? error.code ?? null };
          return null;
        }
      })();
      const ready = await Promise.race([http, observer.ready]);
      running();
      if (ready) return ready;
    } finally {
      cancelled = true; clearTimeout(timer); controller.abort();
    }
    await Promise.race([sleep(Math.min(100, Math.max(0, deadline - now()))), observer.ready]);
  }
  running();
  if (observer.current) return observer.current;
  throw new Error(`Native Chromium CDP startup timed out: ${getStderr()}`);
}

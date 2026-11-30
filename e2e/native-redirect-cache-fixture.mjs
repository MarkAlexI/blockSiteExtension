import assert from 'node:assert/strict';
import { createServer } from 'node:https';
import { randomUUID } from 'node:crypto';
import { createLoopbackTls } from './loopback-tls.mjs';

const HOST = 'redirect-cache.bd-e2e.test';

// No request interception, forwarding or external DNS. Each fresh profile gets
// its own TLS leaf and unguessable case URLs; only browser HTTP caching is used.
export async function startNativeRedirectCacheFixture() {
  const tls = await createLoopbackTls({ dnsNames: [HOST] });
  const origin = `https://${HOST}`, cases = new Map(), requests = [];
  let closing;
  const server = createServer({ key: tls.key, cert: tls.cert }, (request, response) => {
    const url = new URL(request.url, origin), [, kind, caseId, ...extra] = url.pathname.split('/');
    const entry = cases.get(caseId);
    response.setHeader('cache-control', 'no-store');
    if (!entry || extra.length || !['neutral', 'redirect', 'landing'].includes(kind)) {
      response.writeHead(404); response.end('Unknown fixture'); return;
    }
    const record = { caseId: entry.caseId, kind, at: Date.now(),
      url: url.href, encrypted: Boolean(request.socket.encrypted), tlsProtocol: request.socket.getProtocol() };
    requests.push(record);
    response.on('finish', () => Object.assign(record, { finishedAt: Date.now(), status: response.statusCode }));
    if (kind === 'neutral') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end(`<!doctype html><title>R10 neutral</title><a id="navigate" href="${entry.sourceUrl}">Navigate</a>`);
      return;
    }
    record.token = randomUUID();
    response.setHeader('cache-control', 'private, max-age=300');
    response.setHeader('etag', `"${record.token}"`);
    if (kind === 'redirect') {
      record.location = entry.landingUrl;
      response.writeHead(entry.status, { location: entry.landingUrl }); response.end(); return;
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(`<!doctype html><title>R10 cached landing</title><h1 id="allowed-resource">Cached landing</h1><script>
window.__bdCacheVisit = { token: ${JSON.stringify(record.token)}, href: location.href,
  timeOrigin: performance.timeOrigin, pageshowPersisted: null };
addEventListener('pageshow', event => { window.__bdCacheVisit.pageshowPersisted = event.persisted; });
console.info('bd-r10-executed:' + window.__bdCacheVisit.token);
</script>`);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return { origin, networkOrigin: `https://127.0.0.1:${server.address().port}`, spki: tls.spki, ca: tls.ca,
    hostResolverRules: `MAP ${HOST}:443 127.0.0.1:${server.address().port}, MAP * ~NOTFOUND`, requests,
    createCase(status, mode, ruleId) {
      assert.ok([301, 302].includes(status) && ['always', 'daily_limit'].includes(mode));
      // Absolute rule targets intentionally ignore query text during runtime
      // normalization. Different cases therefore need distinct path segments.
      const caseId = randomUUID();
      const entry = { caseId, status, mode, ruleId, sourceUrl: `${origin}/redirect/${caseId}#entry%2Ffragment`,
        landingUrl: `${origin}/landing/${caseId}#landing%2Ffragment`, neutralUrl: `${origin}/neutral/${caseId}` };
      cases.set(caseId, entry); return entry;
    },
    close() {
      return closing ||= new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve()); server.closeAllConnections();
      });
    }
  };
}

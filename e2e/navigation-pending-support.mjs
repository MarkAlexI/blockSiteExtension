import { randomUUID } from 'node:crypto';
import { cleanupDeadline } from './bounded-cleanup.mjs';
import { installPendingPageProbe, installPendingPageRelay, readPendingPageRelay,
  releasePendingPageRelay, closePendingPageRelay } from './navigation-pending-probes.mjs';

// After installation, only the inert extension observer is evaluated. Existing
// code in the old document publishes native observations without a CDP read.
// BroadcastChannel does not send runtime messages or wake a stopped worker.
export async function createPendingPageProbe(observer, page, options) {
  const channel = `bd-pending-${randomUUID()}`;
  await observer.evaluate(installPendingPageRelay, channel);
  try { await page.evaluate(installPendingPageProbe, { ...options, channel }); }
  catch (error) { await observer.evaluate(closePendingPageRelay).catch(() => {}); throw error; }
  return { read: () => observer.evaluate(readPendingPageRelay),
    release: () => observer.evaluate(releasePendingPageRelay),
    close: () => observer.evaluate(closePendingPageRelay) };
}

// Teardown diagnostics must not replace a scenario failure or prevent its
// attachment. A cleanup-only failure still fails the test.
export async function finishPendingScenario({ failure, evidence, steps, attach }) {
  const failures = [];
  for (const [label, action] of steps) {
    try { await cleanupDeadline(action, label, 3000); }
    catch (error) { failures.push({ label, error: String(error) }); }
  }
  evidence.cleanupErrors = failures;
  if (failure) evidence.failure = { message: failure.message, stack: failure.stack };
  try { await attach(evidence); }
  catch (error) { failures.push({ label: 'evidence attachment', error: String(error) }); }
  if (failure) throw failure;
  if (failures.length) throw new AggregateError(failures.map(f => new Error(`${f.label}: ${f.error}`)), 'Pending scenario cleanup failed');
}

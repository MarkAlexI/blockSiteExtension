import {mkdirSync, writeFileSync, renameSync} from 'node:fs';
import path from 'node:path';
import {stripVTControlCharacters} from 'node:util';

const short = (value, limit = 1800) => stripVTControlCharacters(String(value ?? '')).slice(0, limit);
const errorText = error => ({message: short(error?.message ?? error?.value ?? error)});
const stepPath = step => {
  const titles = [];
  for (let current = step; current && titles.length < 16; current = current.parent) titles.unshift(short(current.title, 400));
  return titles;
};
const nativeEvidenceNames = new Set(['native-process-startup-failure', 'native-cdp-setup-failure', 'native-pages-before-cdp',
  'native-i18n-worker', 'native-i18n-final']);
function nativeEvidence(attachments = []) {
  return attachments.filter(item => nativeEvidenceNames.has(item.name)).slice(-5).map(item => {
    const entry = {name: item.name};
    if (item.contentType !== 'application/json' || !Buffer.isBuffer(item.body)) return {...entry, omitted: 'no inline JSON'};
    if (item.body.length > 65536) return {...entry, bytes: item.body.length, omitted: 'JSON exceeds 64 KiB'};
    try { return {...entry, value: JSON.parse(item.body.toString('utf8'))}; }
    catch { return {...entry, omitted: 'invalid JSON'}; }
  });
}

// Observe reporter events only: no browser calls, retries, readiness changes or
// assertion/status overrides. Preserve the setup call even when teardown later
// produces many successful diagnostic steps or the full trace ZIP is too large.
export default class CompactFailureReporter {
  constructor({outputFile = 'failure-diagnostics.json'} = {}) {
    this.outputFile = path.resolve(outputFile);
    this.running = new Map();
    this.failures = [];
    this.globalErrors = [];
    this.counts = {};
    this.rootDir = process.cwd();
    this.status = 'not-started';
    this.metadata = null;
  }

  printsToStdio() { return true; }

  onBegin(config) {
    this.rootDir = config.rootDir;
    this.metadata = {platform: process.platform, architecture: process.arch, node: process.version,
      playwrightVersion: config.version ?? null, group: config.metadata?.group ?? null};
    this.status = 'running';
    this.flush();
  }

  onTestBegin(test, result) {
    this.running.set(result, {test, pending: new Map(), ids: new WeakMap(), sequence: 0,
      recent: [], firstStepError: null, stepErrors: []});
  }

  onStepBegin(test, result, step) {
    const state = this.running.get(result);
    if (!state) return;
    const sequence = ++state.sequence;
    state.ids.set(step, sequence);
    state.pending.set(step, {sequence, parentSequence: state.ids.get(step.parent) ?? null,
      title: short(step.title, 400), category: short(step.category, 80), path: stepPath(step),
      location: step.location ? {file: path.relative(this.rootDir, step.location.file),
        line: step.location.line, column: step.location.column} : null,
      startedAt: step.startTime.toISOString()});
  }

  pendingSteps(state) {
    return [...state.pending.values()].slice(-16).map(record => ({...record,
      elapsedMs: Math.max(0, Date.now() - Date.parse(record.startedAt))}));
  }

  onStepEnd(test, result, step) {
    const state = this.running.get(result), pending = state?.pending.get(step);
    if (!pending) return;
    state.pending.delete(step);
    const record = {...pending, durationMs: step.duration,
      status: step.error ? 'failed' : 'completed', ...(step.error ? {error: errorText(step.error)} : {})};
    state.recent.push(record);
    if (state.recent.length > 8) state.recent.shift();
    if (step.error) {
      const observed = {step: record, pendingSteps: this.pendingSteps(state)};
      state.firstStepError ??= observed;
      state.stepErrors.push(observed);
      if (state.stepErrors.length > 8) state.stepErrors.shift();
    }
  }

  onTestEnd(test, result) {
    const state = this.running.get(result);
    this.counts[result.status] = (this.counts[result.status] || 0) + 1;
    if (result.status !== test.expectedStatus && result.status !== 'skipped') {
      const failure = {id: test.id, title: short(test.title, 800), titlePath: test.titlePath().map(title => short(title, 400)),
        expectedStatus: test.expectedStatus, status: result.status, retry: result.retry,
        workerIndex: result.workerIndex, durationMs: result.duration,
        errors: result.errors.slice(0, 4).map(errorText),
        pendingSteps: state ? this.pendingSteps(state) : [],
        firstStepError: state?.firstStepError ?? null, stepErrors: state?.stepErrors ?? [],
        recentSteps: state?.recent ?? [], nativeEvidence: nativeEvidence(result.attachments)};
      this.failures.push(failure);
      // This small record remains usable through job logs if artifact download
      // is unavailable. Error snapshots describe observations, not root causes.
      const signal = failure.firstStepError?.step;
      console.error('BD_E2E_FAILURE ' + JSON.stringify({id: failure.id, status: failure.status,
        firstStepError: signal ? {title: signal.title, category: signal.category, path: signal.path} : null,
        pending: failure.pendingSteps.map(step => ({title: step.title, category: step.category, path: step.path}))}));
    }
    this.running.delete(result);
    if (this.failures.length) this.flush();
  }

  onError(error) {
    this.globalErrors.push(errorText(error));
    if (this.globalErrors.length > 4) this.globalErrors.shift();
    this.flush();
  }

  onEnd(result) {
    this.status = result.status;
    this.flush();
    // Returning a status would change Playwright's gate; leave it untouched.
  }

  flush() {
    try {
      mkdirSync(path.dirname(this.outputFile), {recursive: true});
      const temporary = `${this.outputFile}.tmp-${process.pid}`;
      writeFileSync(temporary, JSON.stringify({schema: 1, status: this.status, metadata: this.metadata,
        counts: this.counts, failures: this.failures, globalErrors: this.globalErrors,
        unfinishedTests: [...this.running.values()].map(state => ({id: state.test.id,
          title: short(state.test.title, 800), pendingSteps: this.pendingSteps(state)}))}, null, 2) + '\n');
      renameSync(temporary, this.outputFile);
    } catch (error) {
      console.error('BD_E2E_DIAGNOSTICS_WRITE_FAILED ' + short(error.code ?? error.message));
    }
  }
}

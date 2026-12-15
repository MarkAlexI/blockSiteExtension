import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync, mkdirSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import CompactFailureReporter from '../e2e/compact-failure-reporter.mjs';

function fixture(t, {begin = true} = {}) {
  const directory = mkdtempSync(path.join(tmpdir(), 'bd-compact-reporter-'));
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  const outputFile = path.join(directory, 'failure-diagnostics.json');
  const reporter = new CompactFailureReporter({outputFile}), messages = [];
  t.mock.method(console, 'error', message => messages.push(message));
  if (begin) reporter.onBegin({rootDir: directory, version: '1.62.1', metadata: {group: 'core'}});
  const target = {id: '128', title: 'DNR response setup', expectedStatus: 'passed',
    titlePath: () => ['chromium-extension', 'dnr-response.spec.mjs', 'DNR response setup']};
  const result = {status: 'timedOut', retry: 0, workerIndex: 0, duration: 120000,
    errors: [{message: 'Test timeout while setting up extension'}]};
  const step = (title, category = 'pw:api', parent) => ({title, category, parent,
    startTime: new Date(), duration: 1, location: {file: path.join(directory, 'fixtures.mjs'), line: 263, column: 20}});
  return {reporter, target, result, step, messages, directory, outputFile,
    read: () => JSON.parse(readFileSync(outputFile, 'utf8'))};
}

test('pending browser setup retains the nested API call when the test times out before its body', t => {
  const f = fixture(t), {reporter: r, target, result} = f;
  r.onTestBegin(target, result);
  const hook = f.step('Before Hooks', 'hook'), setup = f.step('fixture: extension', 'fixture', hook);
  const launch = f.step('browserType.launchPersistentContext', 'pw:api', setup);
  for (const step of [hook, setup, launch]) r.onStepBegin(target, result, step);
  r.onTestEnd(target, result);
  assert.equal(r.onEnd({status: 'failed'}), undefined, 'reporter cannot override the real runner result');
  const summary = f.read();
  assert.equal(summary.status, 'failed');
  assert.deepEqual(summary.counts, {timedOut: 1});
  assert.deepEqual(summary.failures[0].pendingSteps.at(-1).path,
    ['Before Hooks', 'fixture: extension', 'browserType.launchPersistentContext']);
  assert.equal(summary.failures[0].pendingSteps.at(-1).location.line, 263);
  assert.match(f.messages[0], /BD_E2E_FAILURE.*launchPersistentContext/);
  assert.equal(result.status, 'timedOut');
});

test('the first API error and its open setup parents survive later teardown diagnostics', t => {
  const f = fixture(t), {reporter: r, target, result} = f;
  r.onTestBegin(target, result);
  const setup = f.step('fixture: extension', 'fixture'), api = f.step('worker.evaluate', 'pw:api', setup);
  r.onStepBegin(target, result, setup);r.onStepBegin(target, result, api);
  api.error = {message: 'Worker did not answer'};r.onStepEnd(target, result, api);
  r.onStepEnd(target, result, setup);
  for (let i = 0; i < 30; i++) {
    const cleanup = f.step(`teardown capture ${i}`);r.onStepBegin(target, result, cleanup);r.onStepEnd(target, result, cleanup);
  }
  result.status = 'failed';r.onTestEnd(target, result);r.onEnd({status: 'failed'});
  const failure = f.read().failures[0];
  assert.equal(failure.firstStepError.step.title, 'worker.evaluate');
  assert.deepEqual(failure.firstStepError.pendingSteps.map(step => step.title), ['fixture: extension']);
  assert.equal(failure.firstStepError.step.error.message, 'Worker did not answer');
  assert.equal(failure.pendingSteps.length, 0);
  assert.equal(failure.recentSteps.length, 8);
  assert.equal(failure.recentSteps.at(-1).title, 'teardown capture 29');
});

test('an expected caught API error in a passing attempt is not reported as a failed test or leaked to its retry', t => {
  const f = fixture(t), {reporter: r, target} = f;
  const passing = {...f.result, status: 'passed', errors: []};
  r.onTestBegin(target, passing);
  const expected = f.step('expected rejected navigation');r.onStepBegin(target, passing, expected);
  expected.error = {message: 'intentionally caught'};r.onStepEnd(target, passing, expected);
  r.onTestEnd(target, passing);
  const next = {...f.result, retry: 1};r.onTestBegin(target, next);
  const pending = f.step('new attempt only');r.onStepBegin(target, next, pending);r.onTestEnd(target, next);
  r.onEnd({status: 'failed'});
  const summary = f.read();
  assert.deepEqual(summary.counts, {passed: 1, timedOut: 1});
  assert.equal(summary.failures.length, 1);
  assert.equal(summary.failures[0].retry, 1);
  assert.equal(summary.failures[0].firstStepError, null);
  assert.deepEqual(summary.failures[0].pendingSteps.map(step => step.title), ['new attempt only']);
});

test('large API parameters, attachments, nested child trees and unbounded recent history stay out of compact evidence', t => {
  const f = fixture(t), {reporter: r, target, result} = f;
  r.onTestBegin(target, result);
  for (let i = 0; i < 1000; i++) {
    const step = {...f.step('observed call ' + i), params: {body: 'omitted-test-payload'.repeat(10000)},
      attachments: [{body: Buffer.from('omitted-test-attachment')}], steps: [{secret: 'omitted-child-tree'}]};
    r.onStepBegin(target, result, step);r.onStepEnd(target, result, step);
  }
  for (let i = 0; i < 25; i++) r.onStepBegin(target, result, f.step('pending ' + i));
  result.errors = [{message: '\u001b[31m' + 'x'.repeat(100000) + '\u001b[39m'}];
  r.onTestEnd(target, result);r.onEnd({status: 'failed'});
  const failure = f.read().failures[0], raw = readFileSync(f.outputFile, 'utf8');
  assert.equal(failure.recentSteps.length, 8);assert.equal(failure.pendingSteps.length, 16);
  assert.equal(failure.errors[0].message.length, 1800);
  assert.doesNotMatch(raw, /omitted-test-payload|omitted-test-attachment|omitted-child-tree|\\u001b/);
  assert.ok(statSync(f.outputFile).size < 20000);
});

test('global collection errors and interrupted tests remain distinguishable from native setup failures', t => {
  const f = fixture(t, {begin: false}), {reporter: r, target, result} = f;
  r.onError({message: 'collection module failed'});
  assert.equal(f.read().status, 'not-started');
  r.onBegin({rootDir: f.directory, metadata: {group: 'core'}});
  r.onTestBegin(target, result);
  const pending = f.step('before worker startup', 'fixture');r.onStepBegin(target, result, pending);
  assert.equal(r.onEnd({status: 'interrupted'}), undefined);
  const summary = f.read();
  assert.equal(summary.status, 'interrupted');assert.equal(summary.failures.length, 0);
  assert.equal(summary.unfinishedTests[0].pendingSteps[0].title, 'before worker startup');
  assert.deepEqual(summary.globalErrors, [{message: 'collection module failed'}]);
});

test('a diagnostic write error is visible and never replaces the test gate or original error', t => {
  const f = fixture(t), occupied = path.join(f.directory, 'occupied');mkdirSync(occupied);
  const r = new CompactFailureReporter({outputFile: occupied});
  assert.equal(r.onEnd({status: 'failed'}), undefined);
  assert.ok(f.messages.some(message => message.startsWith('BD_E2E_DIAGNOSTICS_WRITE_FAILED ')));
});

test('owned native startup evidence survives in the compact report while unrelated attachment bodies remain excluded', t => {
  const f = fixture(t), {reporter: r, target, result} = f;
  result.attachments = [
    {name: 'native-process-startup-failure', contentType: 'application/json', body: Buffer.from(JSON.stringify({pid: 123, stderr: 'owned startup failure'}))},
    {name: 'final-extension-state', contentType: 'application/json', body: Buffer.from('{"key":"excluded-state-payload"}')},
    {name: 'screenshot', contentType: 'image/png', body: Buffer.from('excluded-image-bytes')}
  ];
  r.onTestBegin(target, result);r.onTestEnd(target, result);r.onEnd({status: 'failed'});
  assert.deepEqual(f.read().failures[0].nativeEvidence, [{name: 'native-process-startup-failure', value: {pid: 123, stderr: 'owned startup failure'}}]);
  assert.doesNotMatch(readFileSync(f.outputFile, 'utf8'), /excluded-state-payload|excluded-image-bytes/);
});

test('native worker and page catalog failures survive without the full browser trace', t => {
  const f = fixture(t), {reporter: r, target, result} = f;
  const names = ['native-process-startup-failure', 'native-cdp-setup-failure', 'native-pages-before-cdp',
    'native-i18n-worker', 'native-i18n-final'];
  result.attachments = names.map(name => ({name, contentType: 'application/json',
    body: Buffer.from(JSON.stringify({messages: {header: '', deletebtn: ''}, source: name}))}));
  result.attachments.push({name: 'final-extension-state', contentType: 'application/json',
    body: Buffer.from('{"key":"excluded-license-payload"}')});
  r.onTestBegin(target, result);r.onTestEnd(target, result);r.onEnd({status: 'failed'});
  const evidence = f.read().failures[0].nativeEvidence;
  assert.deepEqual(evidence.map(item => item.name), names);
  assert.deepEqual(evidence.at(-1).value.messages, {header: '', deletebtn: ''});
  assert.doesNotMatch(readFileSync(f.outputFile, 'utf8'), /excluded-license-payload/);
});

test('oversized or invalid native catalog evidence remains bounded and cannot change the test status', t => {
  const f = fixture(t), {reporter: r, target, result} = f;
  result.attachments = [
    {name: 'native-i18n-worker', contentType: 'application/json', body: Buffer.alloc(65537, 120)},
    {name: 'native-i18n-final', contentType: 'application/json', body: Buffer.from('invalid JSON')}
  ];
  r.onTestBegin(target, result);r.onTestEnd(target, result);
  assert.equal(r.onEnd({status: 'failed'}), undefined);
  const report = f.read();
  assert.equal(report.status, 'failed');
  assert.equal(report.failures[0].status, 'timedOut');
  assert.deepEqual(report.failures[0].nativeEvidence, [
    {name: 'native-i18n-worker', bytes: 65537, omitted: 'JSON exceeds 64 KiB'},
    {name: 'native-i18n-final', omitted: 'invalid JSON'}
  ]);
});

test('native evidence does not read attachment paths or accept oversized and malformed JSON', t => {
  const f = fixture(t), {reporter: r, target, result} = f;
  result.attachments = [
    {name: 'native-process-startup-failure', contentType: 'application/json', path: '/unread/native-evidence.json'},
    {name: 'native-cdp-setup-failure', contentType: 'application/json', body: Buffer.alloc(65537, 'x')},
    {name: 'native-pages-before-cdp', contentType: 'application/json', body: Buffer.from('{broken')}
  ];
  r.onTestBegin(target, result);r.onTestEnd(target, result);r.onEnd({status: 'failed'});
  assert.deepEqual(f.read().failures[0].nativeEvidence.map(item => item.omitted), ['no inline JSON', 'JSON exceeds 64 KiB', 'invalid JSON']);
});

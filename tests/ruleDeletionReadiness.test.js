import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {FakeDocument} from './helpers/extensionTestHarness.js';
import {RuleDeletionController} from '../rules/ruleDeletion.js';
import {readRuleDeletionReadiness, isRuleDeletionIdle} from '../e2e/rule-deletion-readiness.mjs';

function fixture(t) {
  const document = new FakeDocument();document.activeElement = document.body;
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  globalThis.document = document;
  t.after(() => previous ? Object.defineProperty(globalThis, 'document', previous) : delete globalThis.document);
  const container = document.addElement('rules-container'), row = document.createElement('div');
  row.setAttribute('data-rule-id', '592');container.appendChild(row);
  const button = document.createElement('button');button.className = 'delete-btn';button.textContent = 'Delete';
  row.appendChild(button);button.focus();
  const controller = new RuleDeletionController(key => key, () => {});
  t.after(() => controller.cleanup());
  return {document, row, button, controller, read: () => readRuleDeletionReadiness(592)};
}

function optionsHandler(f) {
  const source = readFileSync(new URL('../options/options.js', import.meta.url), 'utf8');
  const method = source.slice(source.indexOf('  async handleRuleAssignmentDeletion(')).split(/\n  (?=(?:async )?\w+\()/)[0];
  let reads = 0;
  const SettingsManager = {async getSettings() { reads++;return {mode: 'strict', enablePassword: false}; }};
  const C = new Function('SettingsManager', 't', `return class C {${method}}`)(SettingsManager, key => key);
  const c = new C();
  Object.assign(c, {isPro: true, rulesUI: {deletion: f.controller,
    isDeleteConfirmationInProgress: button => f.controller.states.has(button),
    handleRuleDeletion: (...args) => f.controller.run(...args)}, rulesBody: f.row.parentNode,
    rulesClient: {async removeAssignment() { assert.fail('Cancellation cannot mutate a rule'); }},
    logRulesMutationFailure(_label, error) { throw error; }, handleRulesMutationError(error) { throw error; }});
  return {call: () => c.handleRuleAssignmentDeletion({currentTarget: f.button}, 592, 'general', 'generation', 1),
    reads: () => reads, guard: () => c.ruleDeletionRequests.has('assignment:592:general')};
}

test('cancellation can remove its DOM before the actual Options handler releases its rule guard', async t => {
  const f = fixture(t), h = optionsHandler(f);
  const first = h.call();await Promise.resolve();
  assert.equal(f.read().phase, 'waiting');
  f.controller.cancel(f.button);
  assert.equal(f.document.querySelector('.delete-cancel'), null, 'the old cancellation check already succeeds');
  assert.equal(h.guard(), true);
  assert.equal(f.read().phase, 'authorizing');
  assert.equal(isRuleDeletionIdle(f.read()), false);
  const dropped = h.call();
  assert.equal(h.reads(), 1, 'a fresh activation before finally is ignored by the real guard');
  await Promise.all([first, dropped]);
  assert.equal(h.guard(), false);assert.equal(isRuleDeletionIdle(f.read()), true);
  const next = h.call();await Promise.resolve();
  assert.equal(h.reads(), 2);assert.equal(f.read().phase, 'waiting');
  f.controller.cancel(f.button);await next;
});

test('ready confirmation and a running countdown are not mistaken for an idle control', t => {
  const f = fixture(t);let tick;
  t.mock.method(globalThis, 'setInterval', fn => { tick = fn;return 9001; });
  t.mock.method(globalThis, 'clearInterval', () => {});
  f.controller.run(f.button, () => assert.fail('observation cannot delete'), true, null, {countdownSeconds: 1});
  assert.equal(f.read().seconds, '1');assert.equal(isRuleDeletionIdle(f.read()), false);
  tick();
  assert.equal(f.read().phase, 'ready');assert.equal(f.read().seconds, '0');
  assert.equal(f.read().ariaDisabled, 'false');assert.equal(isRuleDeletionIdle(f.read()), false);
  f.controller.cancel(f.button);assert.equal(isRuleDeletionIdle(f.read()), true);
});

test('missing, disconnected, disabled and pending controls cannot acknowledge cancellation', t => {
  const f = fixture(t);assert.equal(isRuleDeletionIdle(f.read()), true);
  f.button.disabled = true;assert.equal(isRuleDeletionIdle(f.read()), false);f.button.disabled = false;
  f.button.setAttribute('aria-busy', 'true');assert.equal(isRuleDeletionIdle(f.read()), false);
  f.button.removeAttribute('aria-busy');f.row.remove();
  assert.equal(f.read().phase, 'missing');assert.equal(isRuleDeletionIdle(f.read()), false);
});

test('the probe is serializable for browser adapters and keeps useful timer/focus evidence', t => {
  const f = fixture(t);f.button.setAttribute('aria-disabled', 'true');
  const value = vm.runInNewContext(`(${readRuleDeletionReadiness.toString()})(592)`, {document: f.document});
  assert.equal(value.phase, 'authorizing');assert.equal(value.focused, true);
  assert.equal(value.connected, true);assert.equal(value.writes, 0);assert.equal(value.active.tag, 'BUTTON');
});

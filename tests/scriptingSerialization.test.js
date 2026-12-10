import test from 'node:test';
import assert from 'node:assert/strict';
import { requirePlainJsonData, inspectVisibilityData, requireVisibilityModuleProvenance } from '../e2e/scripting-serialization-data.mjs';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

for (const visibilityState of ['visible', 'hidden']) for (const hasFocus of [true, false, null]) {
  test(`visibility data keeps its exact JSON/clone shape: ${visibilityState}/${hasFocus}`, () => {
    const value = { visibilityState, hidden: visibilityState === 'hidden', hasFocus };
    const inspected = inspectVisibilityData(value);
    assert.deepEqual(inspected.value, value);
    assert.deepEqual(JSON.parse(inspected.encoded), structuredClone(value));
    assert.equal(inspected.checkedBeforeTransport, true);
  });
}

const invalidData = [
  ['Date', () => new Date(0)], ['Map', () => new Map([['safe', true]])],
  ['Set', () => new Set([true])], ['ArrayBuffer', () => new ArrayBuffer(4)],
  ['typed array', () => new Uint8Array([1])], ['Blob', () => new Blob(['private control'])],
  ['class', () => new (class Visibility { constructor() { this.visible = true; } })()],
  ['transparent Proxy', () => new Proxy({ safe: true }, {})],
  ['function-valued property', () => ({ safe() {} })],
  ['toJSON hook', () => ({ safe: true, toJSON() { return { safe: true }; } })],
  ['undefined property', () => ({ safe: undefined })], ['undefined array entry', () => [undefined]],
  ['Symbol value', () => ({ safe: Symbol('private control') })],
  ['Symbol key', () => ({ [Symbol('private control')]: true })],
  ['BigInt', () => ({ safe: 1n })], ['NaN', () => ({ safe: NaN })],
  ['Infinity', () => ({ safe: Infinity })], ['negative zero', () => ({ safe: -0 })],
  ['sparse array', () => Array(1)], ['array extra key', () => Object.assign([1], { extra: true })],
  ['non-enumerable data', () => Object.defineProperty({}, 'safe', { value: true })],
  ['cycle', () => { const value = {}; value.self = value; return value; }]
];
for (const [name, make] of invalidData) test(`scripting boundary rejects raw ${name} before JSON hides it`, () => {
  assert.throws(() => requirePlainJsonData(make()), /scripting JSON boundary/);
  assert.throws(() => requirePlainJsonData([make()]), /scripting JSON boundary/, 'future args use the same data contract');
});

test('scripting boundary rejects an accessor without invoking its getter', () => {
  let reads = 0;
  const value = Object.defineProperty({}, 'visibilityState', { enumerable: true, get() { reads++; return 'visible'; } });
  assert.throws(() => requirePlainJsonData(value), /descriptor/);
  assert.equal(reads, 0);
});

test('visibility oracle rejects extra, missing and incorrectly typed data even when JSON-safe', () => {
  const valid = { visibilityState: 'visible', hidden: false, hasFocus: true };
  for (const value of [
    { ...valid, pageUrl: 'https://private-control.invalid/' }, { ...valid, hidden: null },
    { ...valid, hasFocus: 'true' }, { visibilityState: 'visible', hidden: false },
    { ...valid, visibilityState: 'private control' }, [valid], Object.assign(Object.create(null), valid)
  ]) assert.throws(() => inspectVisibilityData(value), /visibility schema/);
});

test('checking after bridge JSON would hide a raw class-instance regression', () => {
  class Visibility { constructor() { this.visibilityState = 'visible'; this.hidden = false; this.hasFocus = null; } }
  const raw = new Visibility();
  assert.throws(() => inspectVisibilityData(raw), /prototype/);
  assert.deepEqual(inspectVisibilityData(JSON.parse(JSON.stringify(raw))).value,
    { visibilityState: 'visible', hidden: false, hasFocus: null });
});

test('plain JSON argument data remains accepted without calling custom serialization', () => {
  const input = [{ enabled: true, count: 123417, nullable: null, text: 'a/b#c', values: [false, 0, 43991] }];
  assert.deepEqual(JSON.parse(requirePlainJsonData(input)), input);
});

test('native module provenance uses raw asset bytes, independently of harness function formatting', async () => {
  const bytes = await readFile(new URL('../rules/dailyLimitTracker.js', import.meta.url));
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const result = { modulePath: 'rules/dailyLimitTracker.js', moduleSha256: sha256,
    functionName: 'readAndObserveDailyLimitVisibility', functionSource: 'harness formatting may differ' };
  assert.doesNotThrow(() => requireVisibilityModuleProvenance(result, sha256));
  result.functionSource = 'another formatting';
  assert.doesNotThrow(() => requireVisibilityModuleProvenance(result, sha256));
  const changed = Buffer.concat([bytes, Buffer.from('\n')]);
  assert.throws(() => requireVisibilityModuleProvenance(result, createHash('sha256').update(changed).digest('hex')), /provenance/);
});

test('native module provenance rejects missing, altered and misidentified production assets', () => {
  const sha256 = 'a'.repeat(64), valid = { modulePath: 'rules/dailyLimitTracker.js', moduleSha256: sha256,
    functionName: 'readAndObserveDailyLimitVisibility' };
  for (const patch of [{ moduleSha256: undefined }, { moduleSha256: 'b'.repeat(64) },
    { moduleSha256: '' }, { modulePath: 'other.js' }, { functionName: 'toyProbe' }]) {
    assert.throws(() => requireVisibilityModuleProvenance({ ...valid, ...patch }, sha256), /provenance/);
  }
  for (const expected of ['', undefined, 'x'.repeat(64), 'a'.repeat(63)]) {
    assert.throws(() => requireVisibilityModuleProvenance(valid, expected), /provenance/);
  }
  for (const result of [null, undefined]) assert.throws(() => requireVisibilityModuleProvenance(result, sha256), /provenance/);
});

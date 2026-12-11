import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wasmBytes } from './tiny-wasm.mjs';

test('validate, compile once, instantiate twice (Module is reusable and stateless)', async () => {
  assert.equal(WebAssembly.validate(wasmBytes), true);
  const { module, instance } = await WebAssembly.instantiate(wasmBytes); // bytes overload → {module, instance}
  assert.ok(module instanceof WebAssembly.Module);
  assert.equal(instance.exports.add(2, 40), 42);
  const second = await WebAssembly.instantiate(module);                   // Module overload → Instance only
  assert.ok(second instanceof WebAssembly.Instance);
  assert.notEqual(second.exports.mem, instance.exports.mem, 'each instance owns its own memory');
  assert.deepEqual(WebAssembly.Module.exports(module).map((e) => e.name), ['mem', 'add', 'sum']);
});

test('JS writes into linear memory, Wasm reads it (shared bytes, no copy)', async () => {
  const { instance } = await WebAssembly.instantiate(wasmBytes);
  const heap = new Uint8Array(instance.exports.mem.buffer);
  heap.set([10, 20, 30, 40], 100);
  assert.equal(instance.exports.sum(100, 4), 100);
});

test('grow(): 64 KiB pages, returns old size, detaches the old buffer, RangeError past maximum', async () => {
  const { instance } = await WebAssembly.instantiate(wasmBytes);
  const mem = instance.exports.mem;
  const oldView = new Uint8Array(mem.buffer);
  oldView[5] = 7;
  assert.equal(mem.buffer.byteLength, 65536);
  assert.equal(mem.grow(1), 1, 'returns previous size in pages');
  assert.equal(mem.buffer.byteLength, 2 * 65536);
  assert.equal(oldView.byteLength, 0, 'old view is detached: stale views read nothing');
  assert.equal(new Uint8Array(mem.buffer)[5], 7, 'data survives; only the old view is dead');
  const v = new Uint8Array(mem.buffer); mem.grow(0);
  assert.equal(v.byteLength, 0, 'even grow(0) detaches');
  assert.throws(() => mem.grow(3), RangeError, '2 + 3 > maximum 4');
});

test('missing import → LinkError; bad bytes → CompileError', async () => {
  // module importing env.f : (func)
  const importing = new Uint8Array([0,0x61,0x73,0x6d,1,0,0,0, 1,4,1,0x60,0,0, 2,9,1,3,0x65,0x6e,0x76,1,0x66,0,0]);
  await assert.rejects(WebAssembly.instantiate(importing, {}), TypeError, 'no env object at all → TypeError');
  await assert.rejects(WebAssembly.instantiate(importing, { env: {} }), WebAssembly.LinkError);
  await assert.rejects(WebAssembly.compile(new Uint8Array([0, 1, 2, 3])), WebAssembly.CompileError);
});

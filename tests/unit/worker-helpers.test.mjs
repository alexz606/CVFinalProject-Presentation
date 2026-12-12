// Node checks of the worker's pure helpers (probeSR, sanitizeParams, checkPixels), cut out of the REAL public/js/cv-worker.js
// (owner: qa-test-engineer; ported from Otto's scratch checks). A change to those functions in the worker changes these tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ROOT, loadCv, pipeline as P, MODEL_FILE } from '../helpers/cv.mjs';
import { patch as unpatch } from '../helpers/unpatch-model.mjs';

const src = fs.readFileSync(ROOT + '/public/js/cv-worker.js', 'utf8');
const grab = (start, end) => {
  const a = src.indexOf(start), b = src.indexOf(end);
  assert.ok(a >= 0 && b > a, `cv-worker.js: markers "${start}" .. "${end}" not found; update this test`);
  return src.slice(a, b);
};
const code = grab('const MAX_INPUT_SIDE', 'importScripts') + grab('/** Run one tiny forward', 'let net = null;');
const W = new Function(code + '; return { probeSR, sanitizeParams, checkPixels, withHeartbeat };')();

test('SR self-test passes on the shipped (patched) FSRCNN graph', async () => {
  const cv = await loadCv();
  const net = P.loadFSRCNN(cv, fs.readFileSync(MODEL_FILE));
  try { W.probeSR(cv, net); } finally { net.delete(); }
});

test('SR self-test REJECTS the unpatched graph (DepthToSpace "block_size"): it may load, but must not pass', async () => {
  const cv = await loadCv();
  const { out, renamed } = unpatch(fs.readFileSync(MODEL_FILE));
  assert.ok(renamed > 0, 'the helper renamed the attr (the fixture really is the unpatched graph)');
  let net = null, err = null;
  try { net = P.loadFSRCNN(cv, out); W.probeSR(cv, net); } catch (e) { err = e; } finally { net?.delete(); }
  assert.ok(err, 'an unpatched graph must fail to load or fail the forward self-test');
  const text = typeof err === 'number' ? cv.exceptionFromPtr(err).msg : String(err.message || err);
  assert.ok(text.length > 0);
});

test('sanitizeParams keeps the 4 user keys, clamps sharpen, drops everything else, rejects bad values', () => {
  assert.deepEqual(W.sanitizeParams({ scratches: false, denoise: 'high', sharpen: 9, enlarge: 1, maxWorkSide: 99999, tuned: { x: 1 } }),
    { scratches: false, denoise: 'high', sharpen: 1.5, enlarge: 1 });
  assert.deepEqual(W.sanitizeParams({ sharpen: -3 }), { sharpen: 0 });
  assert.deepEqual(W.sanitizeParams(undefined), {});
  for (const bad of [{ enlarge: 4 }, { enlarge: '2' }, { denoise: 'max' }, { scratches: 'yes' }, { sharpen: 'x' }, { sharpen: NaN }, { sharpen: true }, 'str'])
    assert.throws(() => W.sanitizeParams(bad), RangeError, JSON.stringify(bad));
});

test('sanitizeParams: sharpen must be typeof number and finite (protocol v1.2), no coercion', () => {
  assert.deepEqual(W.sanitizeParams({ sharpen: 0.8 }), { sharpen: 0.8 });
  assert.deepEqual(W.sanitizeParams({ scratches: true }), { scratches: true }, 'missing sharpen key = worker default');
  for (const v of ['0.8', '', null, [1], true, Infinity])
    assert.throws(() => W.sanitizeParams({ sharpen: v }), RangeError, `sharpen ${JSON.stringify(v)} (${typeof v})`);
});

test('checkPixels validates size and buffer length before any Mat exists', () => {
  W.checkPixels(2, 3, new ArrayBuffer(24));
  assert.throws(() => W.checkPixels(2, 3, new ArrayBuffer(23)), /expected width\*height\*4 = 24/);
  assert.throws(() => W.checkPixels(0, 3, new ArrayBuffer(0)), RangeError);
  assert.throws(() => W.checkPixels(5000, 1, new ArrayBuffer(20000)), RangeError);
  assert.throws(() => W.checkPixels(2.5, 2, new ArrayBuffer(20)), RangeError);
  assert.throws(() => W.checkPixels(2, 3, new Uint8Array(24)), RangeError, 'a typed array is not an ArrayBuffer');
});

test('withHeartbeat calls beat() after every forward() and passes everything else through', () => {
  let beats = 0, forwards = 0;
  const fake = { forward: (x) => { forwards++; return x * 2; }, setInput(v) { this.v = v; return this; }, prop: 5 };
  const net = W.withHeartbeat(fake, () => beats++);
  assert.equal(net.forward(21), 42); net.forward(1);
  assert.equal(beats, 2); assert.equal(forwards, 2);
  net.setInput(7); assert.equal(fake.v, 7, 'methods keep their this');
  assert.equal(net.prop, 5);
});

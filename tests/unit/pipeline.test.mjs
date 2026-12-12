// Pipeline unit, quality and Mat-leak tests (owner: qa-test-engineer). Runs the SHIPPED public/js/pipeline.js
// with the SHIPPED public/vendor/opencv-4.12.0.js in Node.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadCv, loadNet, pipeline as P, readRGBA, MODEL_FILE } from '../helpers/cv.mjs';
import { installLeakDetector } from '../helpers/leaks.mjs';

let cv, net, leaks;
before(async () => { cv = await loadCv(); leaks = installLeakDetector(cv); net = await loadNet(); leaks.keep(net); });

const psnr = (a, b) => {               // RGB(A) PSNR over the first 3 channels
  let se = 0, n = 0; const ca = a.channels(), cb = b.channels();
  for (let i = 0, j = 0; i < a.data.length; i += ca, j += cb) for (let c = 0; c < 3; c++) { const d = a.data[i + c] - b.data[j + c]; se += d * d; n++; }
  return 10 * Math.log10((255 * 255) / (se / n));
};

test('withParams validates and clamps', () => {
  assert.throws(() => P.withParams({ enlarge: 3 }), RangeError);
  assert.throws(() => P.withParams({ denoise: 'ultra' }), RangeError);
  assert.throws(() => P.withParams({ denoise: 'constructor' }), RangeError);
  assert.equal(P.withParams({ sharpen: 9 }).sharpen, 1.5);
  assert.equal(P.withParams({ sharpen: -2 }).sharpen, 0);
  assert.equal(P.withParams({ enlarge: '1' }).enlarge, 1);
  assert.equal(P.withParams({ scratches: false }).scratches, false);
  assert.equal(P.withParams({}, { detectKernel: 8 }).detectKernel, 9);
});

test('page params cannot override tuned internals; tuned values only come through opts.tuned', async () => {
  const q = P.withParams({ maxWorkSide: 99999, detectThreshold: 1, damagedScratchesPerMP: 0, __proto__x: 1 });
  for (const k of ['maxWorkSide', 'detectThreshold', 'damagedScratchesPerMP']) assert.equal(q[k], P.DEFAULTS[k], k);
  assert.ok(!('__proto__x' in q));
  assert.equal(P.withParams({}, { detectThreshold: 20 }).detectThreshold, 20);
  assert.throws(() => P.withParams({}, { nope: 1 }), RangeError);           // typo in a tuned key
  assert.throws(() => P.withParams({}, { sharpen: 1 }), RangeError);        // user keys are not tuned
  assert.throws(() => P.withParams({}, { maxWorkSide: NaN }), RangeError);
  assert.equal(JSON.parse(JSON.stringify(q)).maxWorkSide, P.DEFAULTS.maxWorkSide, 'resolved params serialize');
  const rgba = await readRGBA('public/samples/sample-portrait.jpg');
  const a = P.restore(cv, rgba, { enlarge: 1, maxWorkSide: 64 }), b = P.restore(cv, rgba, { enlarge: 1 }, { tuned: { maxWorkSide: 64 } });
  try {
    assert.equal(Math.max(a.width, a.height), Math.min(P.DEFAULTS.maxWorkSide, Math.max(rgba.cols, rgba.rows)), 'page maxWorkSide ignored');
    assert.equal(Math.max(b.width, b.height), 64, 'opts.tuned maxWorkSide applied');
    assert.equal(b.params.maxWorkSide, 64);
  } finally { for (const m of [rgba, a.rgba, b.rgba]) m.delete(); }
});

test('cvReady fixed Mat.clone() to a deep copy', () => {
  const a = new cv.Mat(2, 2, cv.CV_8UC1, new cv.Scalar(1)); const b = a.clone();
  try { b.data[0] = 99; assert.equal(a.data[0], 1); } finally { a.delete(); b.delete(); }
});

test('each stage returns a new Mat of the right size and type', async () => {
  const rgba = await readRGBA('public/samples/sample-street.jpg');
  const rgb = P.toRGB(cv, rgba);
  try {
    assert.equal(rgb.channels(), 3);
    const small = P.limitSize(cv, rgb, 320); assert.equal(Math.max(small.cols, small.rows), 320); small.delete();
    const det = P.detectDamage(cv, rgb, {});
    assert.equal(det.mask.type(), cv.CV_8UC1); assert.equal(det.mask.cols, rgb.cols);
    const a = P.removeScratches(cv, rgb, det.mask, 3), b = P.denoise(cv, a, 'high'), c = P.sharpen(cv, b, 0.8), d = P.enlargeLanczos(cv, c, 2);
    assert.equal(d.cols, rgb.cols * 2); assert.equal(d.rows, rgb.rows * 2);
    for (const m of [det.mask, a, b, c, d]) m.delete();
  } finally { rgba.delete(); rgb.delete(); }
});

test('synthetic samples are detected as damaged and restoring brings them closer to the clean truth', async () => {
  for (const name of ['portrait', 'street']) {
    const dmg = await readRGBA(`public/samples/sample-${name}.jpg`), clean = await readRGBA(`tests/fixtures/sample-${name}-clean.png`);
    const r = P.restore(cv, dmg, { enlarge: 1, sharpen: 0 });
    try {
      assert.equal(r.damaged, true, `${name} should be flagged damaged`);
      const before = psnr(dmg, clean), after = psnr(r.rgba, clean);
      assert.ok(after > before + 1, `${name}: PSNR ${before.toFixed(2)} -> ${after.toFixed(2)} dB should gain > 1 dB`);
    } finally { dmg.delete(); clean.delete(); r.rgba.delete(); }
  }
});

test('the clean synthetic truth is NOT flagged as damaged', async () => {
  const clean = await readRGBA('tests/fixtures/sample-street-clean.png'); const rgb = P.toRGB(cv, clean);
  const det = P.detectDamage(cv, rgb, {});
  try { assert.equal(det.damaged, false, `scratchesPerMP=${det.scratchesPerMP}`); } finally { clean.delete(); rgb.delete(); det.mask.delete(); }
});

test('super resolution is real: FSRCNN beats Lanczos and bicubic on a real photo (x2 from a /2 copy)', async () => {
  assert.ok(fs.statSync(MODEL_FILE).size > 30_000);
  const rgba = await readRGBA('test_set/Photo 15.jpg'); const rgb = P.toRGB(cv, rgba);
  const W = rgb.cols & ~1, H = rgb.rows & ~1, gt = rgb.roi(new cv.Rect(0, 0, W, H)), small = new cv.Mat();
  cv.resize(gt, small, new cv.Size(W / 2, H / 2), 0, 0, cv.INTER_AREA);
  const sr = P.superResolveFSRCNN(cv, net, small), lz = P.enlargeLanczos(cv, small, 2), cu = new cv.Mat();
  cv.resize(small, cu, new cv.Size(W, H), 0, 0, cv.INTER_CUBIC);
  const gtC = new cv.Mat(); gt.copyTo(gtC);
  try {
    const [s, l, c] = [psnr(sr, gtC), psnr(lz, gtC), psnr(cu, gtC)];
    assert.ok(s > l + 0.3 && s > c + 0.3, `FSRCNN ${s.toFixed(2)} dB vs Lanczos ${l.toFixed(2)} / cubic ${c.toFixed(2)}`);
  } finally { for (const m of [rgba, rgb, gt, gtC, small, sr, lz, cu]) m.delete(); }
});

test('restore names the enlargement honestly', async () => {
  const rgba = await readRGBA('public/samples/sample-portrait.jpg');
  const a = P.restore(cv, rgba, {}, { net }), b = P.restore(cv, rgba, {}), c = P.restore(cv, rgba, { enlarge: 1 });
  try {
    assert.equal(a.enlargeMethod, 'fsrcnn-x2'); assert.equal(a.width, rgba.cols * 2);
    assert.equal(b.enlargeMethod, 'lanczos-x2'); assert.equal(b.width, rgba.cols * 2);
    assert.equal(c.enlargeMethod, 'none'); assert.equal(c.width, rgba.cols);
  } finally { for (const m of [rgba, a.rgba, b.rgba, c.rgba]) m.delete(); }
});

// A net whose forward() throws: on the first tile, or after a few good tiles (mid-way through the stage).
const throwingNet = (afterTiles) => {
  let k = 0;
  return { setInput: (b) => net.setInput(b), forward: () => { if (k++ >= afterTiles) throw new Error('stub forward failed'); return net.forward(); } };
};
const LEAK_CASES = [
  ['FSRCNN', {}, () => net],
  ['Lanczos (no net)', {}, () => null],
  ['enlarge:1', { enlarge: 1 }, () => net],
  ['scratches:false', { scratches: false }, () => net],
  ["denoise:'off'", { denoise: 'off' }, () => null],
  ['sharpen:0', { sharpen: 0 }, () => null],
  ['net.forward throws on the first tile', {}, () => throwingNet(0)],
  ['net.forward throws mid-stage', {}, () => throwingNet(3)],
];

for (const [name, params, getNet] of LEAK_CASES) {
  test(`no Mat leaks: 3 full restores, ${name}`, async () => {
    const rgba = await readRGBA('public/samples/sample-street.jpg');
    leaks.reset();
    for (let i = 0; i < 3; i++) P.restore(cv, rgba, params, { net: getNet() }).rgba.delete();
    rgba.delete();
    assert.equal(leaks.count(), 0);
  });
}

test('if FSRCNN throws, enlarge falls back to Lanczos and says so (srError), identical to the no-net result', async () => {
  const rgba = await readRGBA('public/samples/sample-portrait.jpg');
  const results = [];
  try {
    for (const n of [throwingNet(0), throwingNet(3)]) results.push(P.restore(cv, rgba, {}, { net: n }));
    const plain = P.restore(cv, rgba, {}); results.push(plain);
    for (const r of results.slice(0, 2)) {
      assert.equal(r.enlargeMethod, 'lanczos-x2');
      assert.match(r.srError, /stub forward failed/);
      assert.equal(r.width, rgba.cols * 2); assert.equal(r.height, rgba.rows * 2);
      assert.ok(Buffer.from(r.rgba.data).equals(Buffer.from(plain.rgba.data)), 'fallback output = plain Lanczos output');
    }
    assert.equal(plain.srError, null);
  } finally { rgba.delete(); for (const r of results) r.rgba.delete(); }
});

test('enlarge reports progress per tile row from 0.7 to 0.98, never going backwards', async () => {
  const rgba = await readRGBA('public/samples/sample-street.jpg');
  const calls = [];
  const r = P.restore(cv, rgba, {}, { net, onProgress: (stage, f) => calls.push([stage, f]) });
  try {
    const enl = calls.filter(([s]) => s === 'enlarge').map(([, f]) => f);
    const rows = Math.ceil(Math.min(rgba.rows, Math.round(rgba.rows * Math.min(1, P.DEFAULTS.maxWorkSide / Math.max(rgba.cols, rgba.rows)))) / 160);
    assert.equal(enl.length, 1 + rows, `enlarge calls ${enl}`);
    assert.equal(enl[0], 0.7); assert.ok(Math.abs(enl.at(-1) - 0.98) < 1e-9, `last ${enl.at(-1)}`);
    const all = calls.map(([, f]) => f);
    for (let i = 1; i < all.length; i++) assert.ok(all[i] >= all[i - 1], `progress went backwards: ${all}`);
  } finally { rgba.delete(); r.rgba.delete(); }
});

test('giant candidate components are handled explicitly (The Lost Cyclist: 58 % of the frame is one component)', async () => {
  const rgba = await readRGBA('test_set/The Lost Cyclist.jpg'); const rgb = P.toRGB(cv, rgba);
  leaks.reset();
  const d0 = P.detectDamage(cv, rgb, {}), d5 = P.detectDamage(cv, rgb, {}, { tuned: { splitLevels: 5 } });
  try {
    assert.ok(d0.giantFraction > 0.5, `giantFraction ${d0.giantFraction}`);
    assert.ok(d0.droppedComponents >= 1 && d0.splitComponents === 0);
    assert.ok(d5.splitComponents >= 1 && d5.droppedComponents === 0, JSON.stringify(d5));
    assert.ok(d5.scratches >= d0.scratches);
  } finally { for (const m of [rgba, rgb, d0.mask, d5.mask]) m.delete(); }
  assert.equal(leaks.count(), 0);
});

test('the leak detector catches a leaky function (and C++-returned Mats)', () => {
  leaks.reset();
  const m = new cv.Mat(4, 4, cv.CV_8UC1); const k = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3));
  assert.equal(leaks.count(), 2);
  m.delete(); k.delete();
  assert.equal(leaks.count(), 0);
});

test('Wasm heap stops growing across repeated restores', async () => {
  const rgba = await readRGBA('public/samples/sample-portrait.jpg');
  P.restore(cv, rgba, {}, { net }).rgba.delete();               // warm-up may grow the heap once
  const heap = cv.HEAP8.length;
  for (let i = 0; i < 8; i++) P.restore(cv, rgba, {}, { net }).rgba.delete();
  rgba.delete();
  assert.equal(cv.HEAP8.length, heap);
});

test('a pipeline error still frees its Mats', () => {
  leaks.reset();
  const bad = new cv.Mat(10, 10, cv.CV_8UC3);
  const badMask = new cv.Mat(5, 5, cv.CV_8UC1);                  // wrong size -> OpenCV throws
  assert.throws(() => P.removeScratches(cv, bad, badMask, 3));
  bad.delete(); badMask.delete();
  assert.equal(leaks.count(), 0);
});

test('an error thrown by onProgress during FSRCNN propagates: no Lanczos fallback, no srError, no leaks', async () => {
  const rgba = await readRGBA('public/samples/sample-portrait.jpg');
  const boom = new Error('heartbeat failed');
  let srCalls = 0;
  // Throw on the first per-tile-row callback, i.e. from INSIDE superResolveFSRCNN (fraction > 0.7).
  const onProgress = (stage, f) => { if (stage === 'enlarge' && f > 0.7) { srCalls++; throw boom; } };
  leaks.reset();
  let result = null;
  try {
    assert.throws(() => { result = P.restore(cv, rgba, {}, { net, onProgress }); }, (e) => e === boom);
    assert.equal(result, null, 'restore must not return a (Lanczos) result');
    assert.equal(srCalls, 1, 'the callback ran once, inside the FSRCNN tile loop');
  } finally { rgba.delete(); if (result) result.rgba.delete(); }
  assert.equal(leaks.count(), 0);
});

// Regression for the stale data32S view: force a REAL Wasm heap growth right after every
// connectedComponentsWithStats call (growth detaches every typed-array view taken earlier). If detectDamage
// took a heap view (labels/stats/flat/lineMap/keepMask/giant/mask) before the call, the mask changes or it throws.
test('detectDamage reads heap views only after connectedComponentsWithStats (forced heap growth leaves the mask unchanged)', async () => {
  const rgba = await readRGBA('test_set/The Lost Cyclist.jpg', { maxSide: 800 }); const rgb = P.toRGB(cv, rgba);
  const opts = { tuned: { splitLevels: 1 } };          // 3 calls: level 0, level 1 (inside the giant), addRepairLines
  const real = cv.connectedComponentsWithStats, ballast = [];
  let calls = 0, grows = 0, ref = null, got = null;
  const hook = function (...a) {
    const n = real.apply(this, a); calls++;
    const len = cv.HEAP8.length;
    while (cv.HEAP8.length === len) ballast.push(new cv.Mat(1, 8 << 20, cv.CV_8UC1));
    grows++; return n;
  };
  if (real.overloadTable) hook.overloadTable = real.overloadTable;   // Embind dispatches overloads through it
  if ('argCount' in real) hook.argCount = real.argCount;
  leaks.reset();
  try {
    ref = P.detectDamage(cv, rgb, {}, opts);
    const heap0 = cv.HEAP8.length;
    cv.connectedComponentsWithStats = hook;
    try { got = P.detectDamage(cv, rgb, {}, opts); } finally { cv.connectedComponentsWithStats = real; }
    assert.ok(calls >= 3 && grows === calls && cv.HEAP8.length > heap0, `calls ${calls}, grows ${grows}`);
    assert.ok(got.splitComponents >= 1, 'the split level (second labelling) ran');
    assert.ok(cv.countNonZero(ref.mask) > 0, 'reference mask is not empty');
    assert.deepEqual({ ...got, mask: 0 }, { ...ref, mask: 0 }, 'same counts');
    assert.ok(Buffer.from(got.mask.data).equals(Buffer.from(ref.mask.data)), 'same mask after forced heap growth');
  } finally {
    for (const m of [rgba, rgb, ...ballast]) m.delete();
    if (ref) ref.mask.delete(); if (got) got.mask.delete();
  }
  assert.equal(leaks.count(), 0);
});

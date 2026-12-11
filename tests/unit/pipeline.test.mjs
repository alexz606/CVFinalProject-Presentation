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
  assert.equal(P.withParams({ sharpen: 9 }).sharpen, 1.5);
  assert.equal(P.withParams({ detectKernel: 8 }).detectKernel, 9);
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

test('no Mat leaks: every handle the pipeline creates is deleted (3 full restores with FSRCNN)', async () => {
  const rgba = await readRGBA('public/samples/sample-street.jpg');
  leaks.reset();
  for (let i = 0; i < 3; i++) P.restore(cv, rgba, {}, { net }).rgba.delete();
  rgba.delete();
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

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCv } from '../../../_tools/opencv.mjs';
import { installMatLeakDetector, psnr, scratchedFixture } from './quality.mjs';
import { removeScratches } from './remove-scratches.mjs';

const cv = await loadCv();
const leaks = installMatLeakDetector(cv);
const f = scratchedFixture(cv);

test('PSNR helper follows the OpenCV definition', () => {
  assert.equal(psnr(f.truth, f.truth), Infinity, 'identical → MSE 0 → handled, no divide-by-zero NaN');
  const off = f.truth.map((v) => Math.min(255, v + 10));      // every pixel +10 (none clip here)
  assert.equal(psnr(off, f.truth).toFixed(2), (10 * Math.log10(255 ** 2 / 100)).toFixed(2)); // 28.13 dB
});

test('scratch removal improves quality against ground truth (regression thresholds)', () => {
  const r = removeScratches(cv, f.damaged, f.w, f.h);
  const before = { all: psnr(f.damaged, f.truth), scratch: psnr(f.damaged, f.truth, f.mask) };
  const after = { all: psnr(r.pixels, f.truth), scratch: psnr(r.pixels, f.truth, f.mask) };
  // measured 2026-12-11 on opencv.js 4.12: 18.29 → 47.63 dB overall, 4.14 → 35.52 dB inside the scratches
  assert.ok(after.all > 45, `overall PSNR ${after.all.toFixed(2)}`);
  assert.ok(after.scratch > 33, `scratch-area PSNR ${after.scratch.toFixed(2)}`);
  assert.ok(after.scratch - before.scratch > 25, 'big local gain: global PSNR alone would hide local failures');
  let hit = 0, total = 0;
  for (let i = 0; i < f.mask.length; i++) if (f.mask[i]) { total++; if (r.maskPixels[i]) hit++; }
  assert.equal(hit / total, 1, 'every scratch pixel was detected');
});

test('no Mat leaks over 50 runs (detector needs no help from the code under test)', () => {
  leaks.reset();
  for (let i = 0; i < 50; i++) removeScratches(cv, f.damaged, f.w, f.h);
  assert.equal(leaks.count(), 0);
});

test('the leak detector catches a leaky version', () => {
  leaks.reset();
  const leaky = () => { const m = new cv.Mat(10, 10, cv.CV_8UC1); cv.threshold(m, m, 1, 255, cv.THRESH_BINARY); /* forgot m.delete() */ };
  for (let i = 0; i < 3; i++) leaky();
  assert.equal(leaks.count(), 3);
  leaks.reset();
});

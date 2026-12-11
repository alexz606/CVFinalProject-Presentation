import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCv } from '../../../_tools/opencv.mjs';
import { adaptiveMask, otsuMask } from './threshold.mjs';

const cv = await loadCv();
const W = 600, H = 200;
const truth = new Uint8Array(W * H);
const gray = new cv.Mat(H, W, cv.CV_8UC1);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const bg = Math.round(30 + (200 * x) / (W - 1));
  const mark = ((x + 30) % 60 < 6) && y > 40 && y < 160;     // vertical marks every 60 px, none touching the border
  truth[y * W + x] = mark ? 1 : 0;
  gray.data[y * W + x] = mark ? bg - 25 : bg;
}
const score = (mask) => {
  let tp = 0, fp = 0, pos = 0, neg = 0;
  for (let i = 0; i < mask.length; i++) {
    if (truth[i]) { pos++; if (mask[i]) tp++; } else { neg++; if (mask[i]) fp++; }
  }
  return { recall: tp / pos, fpr: fp / neg };
};

test('adaptive threshold finds the marks everywhere', () => {
  const s = score(adaptiveMask(cv, gray));
  assert.ok(s.recall > 0.95, `recall ${s.recall}`);
  assert.ok(s.fpr < 0.02, `false-positive rate ${s.fpr}`);
});

test('a single global (Otsu) threshold misses many marks under the gradient', () => {
  const a = score(adaptiveMask(cv, gray)), g = score(otsuMask(cv, gray));
  assert.ok(g.recall < 0.8, `otsu recall ${g.recall}`);
  assert.ok(a.recall - g.recall > 0.25);
  gray.delete();
});

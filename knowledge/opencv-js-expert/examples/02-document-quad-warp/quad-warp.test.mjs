import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCv } from '../../../_tools/opencv.mjs';
import { findAndFlatten } from './quad-warp.mjs';
import { liveMats } from '../01-load-and-mat-lifecycle/with-mats.mjs';

const cv = await loadCv();
const truth = [{ x: 150, y: 90 }, { x: 520, y: 130 }, { x: 490, y: 420 }, { x: 110, y: 380 }]; // TL TR BR BL

function scene() {
  const m = new cv.Mat(480, 640, cv.CV_8UC4, new cv.Scalar(35, 30, 30, 255));           // dark table
  const poly = cv.matFromArray(4, 1, cv.CV_32SC2, truth.flatMap((p) => [p.x, p.y]));
  const pv = new cv.MatVector(); pv.push_back(poly);
  cv.fillPoly(m, pv, new cv.Scalar(225, 215, 190, 255));                                   // the print
  poly.delete(); pv.delete();
  return m;
}

test('finds the 4 corners within 3 px and flattens to the expected size', () => {
  const src = scene();
  const r = findAndFlatten(cv, src);
  src.delete();
  assert.ok(r, 'quad not found');
  r.corners.forEach((c, i) => assert.ok(Math.hypot(c.x - truth[i].x, c.y - truth[i].y) <= 3, `corner ${i}: ${JSON.stringify(c)} vs ${JSON.stringify(truth[i])}`));
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const [tl, tr, br, bl] = truth;
  const expW = Math.max(d(tl, tr), d(bl, br)), expH = Math.max(d(tl, bl), d(tr, br));   // 382 x 293
  assert.ok(Math.abs(r.mat.cols - expW) <= 4 && Math.abs(r.mat.rows - expH) <= 4, `size ${r.mat.cols}x${r.mat.rows} vs ${expW.toFixed(0)}x${expH.toFixed(0)}`);
  const mean = cv.mean(r.mat);                                     // whole output should be the print, not the table
  assert.ok(mean[0] > 200, `mean R ${mean[0]}`);
  r.mat.delete();
  assert.equal(liveMats, 0);
});

test('returns null (no crash) when there is no photo outline', () => {
  const blank = new cv.Mat(480, 640, cv.CV_8UC4, new cv.Scalar(90, 90, 90, 255));
  assert.equal(findAndFlatten(cv, blank), null);
  blank.delete();
  assert.equal(liveMats, 0);
});

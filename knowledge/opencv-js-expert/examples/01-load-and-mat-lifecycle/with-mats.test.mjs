import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCv } from '../../../_tools/opencv.mjs';
import { withMats, edgesRGBA, cvErrorMessage, liveMats } from './with-mats.mjs';

const cv = await loadCv();
const W = 640, H = 480;
const img = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4).fill(40) };
for (let y = 100; y < 300; y++) for (let x = 200; x < 400; x++) img.data.fill(220, (y * W + x) * 4, (y * W + x) * 4 + 3);

test('cvReady resolves to an initialized cv (no bare await)', () => {
  assert.equal(typeof cv.Mat, 'function');
  assert.match(cv.getBuildInformation(), /General configuration for OpenCV/);
});

test('pipeline output is correct and copied out of the heap', () => {
  const out = edgesRGBA(cv, img);
  assert.equal(out.width, W); assert.equal(out.height, H);
  let edgePixels = 0;
  for (let i = 0; i < out.data.length; i += 4) if (out.data[i] === 255) edgePixels++;
  assert.ok(edgePixels > 700 && edgePixels < 2000, `square outline expected, got ${edgePixels} edge pixels`);
});

test('200 runs leave 0 live Mats and do not grow the heap', () => {
  edgesRGBA(cv, img); // warm-up
  const before = cv.HEAPU8?.byteLength;
  for (let i = 0; i < 200; i++) edgesRGBA(cv, img);
  assert.equal(liveMats, 0);
  if (before !== undefined) assert.equal(cv.HEAPU8.byteLength, before, 'heap grew => leak');
});

test('a throwing OpenCV call still frees its Mats, and the error is readable', () => {
  let msg;
  try {
    withMats(cv, (track) => {
      const rgba = track(new cv.Mat(10, 10, cv.CV_8UC4));
      const mask = track(new cv.Mat(10, 10, cv.CV_8UC1, new cv.Scalar(0)));
      const dst = track(new cv.Mat());
      cv.inpaint(rgba, mask, dst, 3, cv.INPAINT_TELEA); // RGBA is not supported -> throws a number
    });
  } catch (e) { msg = cvErrorMessage(cv, e); }
  assert.match(msg, /Unsupported format|inpaint/);
  assert.equal(liveMats, 0);
});

test('clone() is a deep copy after cvReady (Emscripten ≥3.1.71 made it shallow; cvReady restores mat_clone)', () => {
  const a = cv.matFromArray(2, 2, cv.CV_8UC1, [1, 2, 3, 4]);
  const b = a.clone();
  try {
    assert.notEqual(b.data.byteOffset, a.data.byteOffset, 'separate pixel buffers');
    b.data[0] = 99;
    assert.equal(a.data[0], 1, 'writing to the clone must not change the original');
    // the raw Embind handle copy is still reachable and IS shallow: never use it for pixels
    const handle = Object.getPrototypeOf(Object.getPrototypeOf(a)).clone ?? null;
    if (handle) { const h = handle.call(a); assert.equal(h.data.byteOffset, a.data.byteOffset); h.delete(); }
  } finally { a.delete(); b.delete(); }
});

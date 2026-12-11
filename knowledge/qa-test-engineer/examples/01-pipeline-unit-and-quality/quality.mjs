// QA helpers: a Mat-leak detector that needs no cooperation from the code under test,
// PSNR as defined in the OpenCV tutorial, and a synthetic "scratched photo" fixture with ground truth.
export function installMatLeakDetector(cv) {
  if (cv.__leak) return cv.__leak;
  const live = new Set();
  const Real = cv.Mat;
  cv.Mat = new Proxy(Real, { construct(target, args) { const m = new target(...args); live.add(m); return m; } });
  cv.__leak = {
    reset() { live.clear(); },
    count() { let n = 0; for (const m of live) { if (m.isDeleted()) live.delete(m); else n++; } return n; },
  };
  return cv.__leak;
}

// PSNR = 10·log10(255² / MSE), optionally only where mask != 0. Returns Infinity for identical images.
export function psnr(a, b, mask = null) {
  let se = 0, n = 0;
  for (let i = 0; i < a.length; i++) {
    if (mask && !mask[i]) continue;
    const d = a[i] - b[i]; se += d * d; n++;
  }
  const mse = se / n;
  return mse === 0 ? Infinity : 10 * Math.log10((255 * 255) / mse);
}

// Deterministic 1-channel fixture: smooth "photo", plus light scratches drawn on a copy, plus the scratch mask.
export function scratchedFixture(cv, w = 320, h = 240) {
  const truth = new cv.Mat(h, w, cv.CV_8UC1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) truth.data[y * w + x] = 60 + Math.round(100 * (x / w)) + Math.round(40 * Math.sin(y / 25));
  cv.circle(truth, new cv.Point(110, 120), 45, new cv.Scalar(40), -1);
  cv.circle(truth, new cv.Point(230, 90), 30, new cv.Scalar(200), -1);
  cv.GaussianBlur(truth, truth, new cv.Size(9, 9), 0);
  const damaged = truth.clone();
  const mask = cv.Mat.zeros(h, w, cv.CV_8UC1);
  const lines = [[[20, 10], [300, 200]], [[40, 230], [180, 5]], [[0, 150], [319, 140]]];
  for (const [[x1, y1], [x2, y2]] of lines) {
    cv.line(damaged, new cv.Point(x1, y1), new cv.Point(x2, y2), new cv.Scalar(250), 2);
    cv.line(mask, new cv.Point(x1, y1), new cv.Point(x2, y2), new cv.Scalar(255), 2);
  }
  const out = { truth: Uint8Array.from(truth.data), damaged: Uint8Array.from(damaged.data), mask: Uint8Array.from(mask.data), w, h };
  truth.delete(); damaged.delete(); mask.delete();
  return out;
}

// Track every Embind handle (Mat, MatVector, Net) the pipeline creates — both `new cv.Mat(...)` and the ones
// returned from C++ (roi, getStructuringElement, Mat.zeros, MatVector.get, blobFromImage, Net.forward).
// count() = handles still alive. Based on knowledge/qa-test-engineer/examples/01 (extended to C++ returns).
// Embind dispatches overloaded functions through fn.overloadTable, so a wrapper must keep it.
const wrap = (f, w) => { if (f.overloadTable) w.overloadTable = f.overloadTable; if ('argCount' in f) w.argCount = f.argCount; return w; };
const isHandle = (v) => v && typeof v === 'object' && typeof v.isDeleted === 'function' && typeof v.delete === 'function';

export function installLeakDetector(cv) {
  if (cv.__leaks) return cv.__leaks;
  const live = new Set();
  const track = (v) => { if (isHandle(v)) live.add(v); return v; };
  for (const cls of ['Mat', 'MatVector']) {
    const Real = cv[cls];
    const P = new Proxy(Real, { construct: (t, args) => track(new t(...args)) });
    for (const k of ['zeros', 'ones', 'eye']) if (typeof Real[k] === 'function') { const f = Real[k]; P[k] = wrap(f, (...a) => track(f.apply(Real, a))); }
    cv[cls] = P;
    for (const k of ['roi', 'get', 'clone', 'mat_clone', 'row', 'col', 'colRange', 'rowRange']) {
      const f = Real.prototype[k];
      if (typeof f === 'function') Real.prototype[k] = wrap(f, function (...a) { return track(f.apply(this, a)); });
    }
  }
  for (const k of ['getStructuringElement', 'blobFromImage', 'readNetFromTensorflow', 'matFromArray', 'matFromImageData']) {
    const f = cv[k]; if (typeof f === 'function') cv[k] = wrap(f, (...a) => track(f.apply(cv, a)));
  }
  if (cv.dnn_Net?.prototype.forward) { const f = cv.dnn_Net.prototype.forward; cv.dnn_Net.prototype.forward = wrap(f, function (...a) { return track(f.apply(this, a)); }); }
  cv.__leaks = {
    reset() { live.clear(); },
    count() { let n = 0; for (const m of live) { if (m.isDeleted()) live.delete(m); else n++; } return n; },
    keep(h) { live.delete(h); },
  };
  return cv.__leaks;
}

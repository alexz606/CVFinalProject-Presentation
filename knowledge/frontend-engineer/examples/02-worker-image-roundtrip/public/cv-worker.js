// Classic worker: the ONLY place cv.* runs. Restores = (here) grayscale + CLAHE as a stand-in pipeline.
importScripts('/vendor/opencv.js');

function cvReady(cv) {                       // hang-safe: never a bare `await cv`
  return new Promise((resolve, reject) => {
    const done = (m) => {
      if (typeof m.then === 'function') delete m.then;              // 4.12: thenable → avoid the await hang
      if (typeof m.Mat?.prototype.mat_clone === 'function') {       // Emscripten ≥3.1.71: clone() is shallow
        m.Mat.prototype.clone = m.Mat.prototype.mat_clone;          // restore OpenCV's deep copy
      }
      resolve(m);
    };
    if (cv instanceof Promise) return cv.then(done, reject);
    if (typeof cv.Mat === 'function') return done(cv);
    const previous = cv.onRuntimeInitialized;                       // chain, never overwrite (4.13 puts its own fix here)
    cv.onRuntimeInitialized = () => { previous?.(); done(cv); };
  });
}
const ready = cvReady(self.cv).then((cv) => { self.postMessage({ type: 'ready' }); return cv; });

self.onmessage = async (e) => {
  const { id, bitmap } = e.data;
  const cv = await ready;
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0); bitmap.close();
  const mats = [];
  const track = (m) => (mats.push(m), m);
  try {
    const src = track(cv.matFromImageData(ctx.getImageData(0, 0, canvas.width, canvas.height)));
    const gray = track(new cv.Mat()); cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    const clahe = track(new cv.CLAHE(2.0, new cv.Size(8, 8)));
    const eq = track(new cv.Mat()); clahe.apply(gray, eq);
    const out = track(new cv.Mat()); cv.cvtColor(eq, out, cv.COLOR_GRAY2RGBA);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(out.data), out.cols, out.rows), 0, 0);  // copy out of the heap
  } finally { mats.forEach((m) => m.delete()); }
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  self.postMessage({ type: 'result', id, blob });
};

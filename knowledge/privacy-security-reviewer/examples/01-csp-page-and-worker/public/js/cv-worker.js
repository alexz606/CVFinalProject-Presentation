// Runs under the WORKER's own CSP (from this file's response headers, not the page's).
self.addEventListener('error', (e) => self.postMessage({ status: 'error', message: e.message }));
const report = {};
importScripts('/vendor/opencv-4.12.0.js');
function cvReady(cv) {
  return new Promise((resolve, reject) => {
    const done = (m) => { if (typeof m.then === 'function') delete m.then; resolve(m); };
    if (cv instanceof Promise) return cv.then(done, reject);
    if (typeof cv.Mat === 'function') return done(cv);
    const previous = cv.onRuntimeInitialized;
    cv.onRuntimeInitialized = () => { previous?.(); done(cv); };
  });
}
cvReady(self.cv).then(async (cv) => {
  const m = new cv.Mat(4, 4, cv.CV_8UC1, new cv.Scalar(7)); const v = m.data[0]; m.delete();
  try { await fetch('https://tracker.example/collect', { method: 'POST' }); report.workerFetch = 'sent'; } catch (e) { report.workerFetch = e.name; }
  self.postMessage({ status: 'ready', matValue: v, ...report });
}, (e) => self.postMessage({ status: 'error', message: String(e) }));

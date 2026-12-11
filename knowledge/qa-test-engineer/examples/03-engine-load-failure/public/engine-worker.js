// If this importScripts fails, the worker throws → the page's worker.onerror fires.
importScripts('/vendor/opencv.js');
function cvReady(cv) {
  return new Promise((resolve, reject) => {
    const done = (m) => { if (typeof m.then === 'function') delete m.then; resolve(m); };
    if (cv instanceof Promise) return cv.then(done, reject);
    if (typeof cv.Mat === 'function') return done(cv);
    const previous = cv.onRuntimeInitialized;
    cv.onRuntimeInitialized = () => { previous?.(); done(cv); };
  });
}
cvReady(self.cv).then((cv) => self.postMessage({ type: 'ready', version: cv.getBuildInformation().match(/Version control:\s*(\S+)/)?.[1] ?? 'unknown' }));

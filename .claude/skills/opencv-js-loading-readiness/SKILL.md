---
name: opencv-js-loading-readiness
description: "Load opencv.js safely and detect when it is ready: Promise vs thenable Module builds, the hang-safe cvReady() helper, load timeouts and error reporting. Use for any code that loads or waits for OpenCV.js."
metadata:
  roster-id: C1
  owner: webassembly-expert
  shared-by: [opencv-js-expert, frontend-engineer]
---
# Loading opencv.js & readiness

Never write a bare `await cv`. On thenable-Module builds it spins forever and freezes the thread (verified).

```js
function cvReady(cv) {
  return new Promise((resolve, reject) => {
    const done = (m) => { if (typeof m.then === 'function') delete m.then; resolve(m); };
    if (cv instanceof Promise) return cv.then(done, reject);
    if (typeof cv.Mat === 'function') return done(cv);
    cv.onRuntimeInitialized = () => done(cv);
  });
}
```

- Worker: `importScripts('/vendor/opencv-4.13.0.js'); self.cv = await cvReady(self.cv); postMessage({type:'ready'})`.
- Page: a 30 s ready-timeout → "Image engine failed to load" + Retry (= recreate the worker). Handle `worker.onerror` (404/parse error).
- Self-host a version-pinned file. Never hot-link docs.opencv.org.
- Ready means `typeof cv.Mat === 'function'`.

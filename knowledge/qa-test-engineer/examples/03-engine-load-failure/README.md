# Example 03: failure mode "the engine can't load"

**What good looks like** (`../../docs/05-failure-mode-checklist.md`)
- Cause the failure on purpose with network interception (`context.route`), which also catches requests made **from workers**.
- The app shows a specific message and a **Try again** button. A stuck download hits a **load timeout** instead of spinning forever.
- Recovery is tested too: un-route, press Try again, and the real opencv.js loads (the version is read from `getBuildInformation()`).

Files: `public/index.html` (engine supervisor), `public/engine-worker.js` (classic worker: `importScripts` + `cvReady`), `engine-failure.test.mjs` (2 tests, headless Chromium, real opencv.js 4.12 from `knowledge/.cache`).

**Bug this example found:** the first supervisor called `fail()` twice. The load timeout terminated the worker, the aborted `importScripts` then fired `onerror` anyway, and the second call overwrote "timeout" with "NetworkError". A supervisor must **settle each start exactly once** (`settled` flag), and handlers must close over *that* worker (`w`), not a shared variable a retry may already have replaced.

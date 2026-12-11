# Example 03: heavy work in a worker, zero-copy transfer, terminate to cancel

**What good looks like** (`../../docs/05-web-workers-and-transferables.md`)
- Heavy work runs in a **classic** worker (opencv.js uses `importScripts`). The page stays responsive.
- Pixels travel as **transferables**: the sender's buffer is detached (`byteLength === 0`), with no copy.
- Every job has an id and a timeout. Cancel = `worker.terminate()` + a fresh worker. A stuck job can never freeze the app.

Files: `public/index.html`, `public/worker.js` (a minimal version of the app's worker client and worker), `worker.test.mjs` (proof in headless Chromium).

The test proves:
1. The transferred buffer is detached on the page, and the worker received all its bytes and sent back a transferred result.
2. While the worker busy-loops for 1.5 s, page timers keep firing (the main thread is not blocked).
3. A job that never finishes hits its timeout. `terminate()` stops it, and a new worker answers the next job.

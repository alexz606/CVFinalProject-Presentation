# Worker protocol (v1.2)

The page talks to one classic Web Worker, `public/js/cv-worker.js`, through `public/js/engine.js`. All OpenCV work happens in the worker; the page never touches `cv`. Owner: webassembly-expert. Consumers: frontend-engineer (`main.js`), qa-test-engineer.

v1.2 (additive): `result.srError`, per-tile-row `enlarge` progress. The worker never passes `opts.tuned` to the pipeline.

v1.1 is backwards compatible with v1 for `main.js`: same Engine API, same message names. Changes: worker-side param/buffer validation, an SR self-test at start-up, `heapBytes` on `ready`/`error`, and the supervisor rules below (cancel while loading, busy rejection, recycle on error/heap, liveness timeout).

## Loading
| Step | Where | Detail |
|---|---|---|
| 1 | worker | `importScripts('/vendor/opencv-4.12.0.js', '/js/pipeline.js')`, once per worker |
| 2 | worker | hardened `cvReady(cv)`: deletes the thenable `.then`, restores deep `Mat.prototype.clone = mat_clone`. Never a bare `await cv`. |
| 3 | worker | `fetch('/models/fsrcnn-x2-1.0.0.pb')` then `RestorePipeline.loadFSRCNN(cv, bytes)`. |
| 4 | worker | **SR self-test**: one forward pass on a 16x16 constant `CV_32FC1` blob. `sr: true` only if it returns exactly 1x1x32x32 finite values. Loading alone is not proof: an unsupported layer (e.g. the unpatched DepthToSpace graph) fails only in `forward()`. On any failure the net is deleted, `sr: false`, `srError` says why, and enlargement uses Lanczos (named honestly). |
| 5 | page | `engine.start()` waits for `ready` with a 60 s timeout, then fails once (the supervisor settles exactly once; a late `onerror` after `terminate()` is ignored). |

## Engine API (main thread, unchanged)
| Member | Behaviour |
|---|---|
| `new Engine({ workerUrl, readyTimeoutMs = 60000, jobTimeoutMs = 120000, jobMaxMs = 600000, heapLimitBytes = 768 MiB })` | all options optional |
| `start()` | starts or reuses the worker; resolves `{ version, sr, srError }` |
| `restore(image, params, { onProgress })` | `image` = `{ width, height, data: Uint8ClampedArray }` (copied; the caller's array stays usable). Resolves with the `result` message. `onProgress(stage, fraction)` |
| `cancel()` | rejects the current job with `name === 'AbortError'` |
| `state` event | `detail.state`: `'loading' \| 'ready' \| 'restarting' \| 'error'` (+ `version`, `sr`, `srError` on ready; `message` on error) |
| `restarts` | number of worker recycles (diagnostics/tests) |

## Messages page -> worker
| `type` | Fields | Transfer list |
|---|---|---|
| `restore` | `id: number`, `width: number`, `height: number`, `buffer: ArrayBuffer` (RGBA, exactly `width*height*4` bytes), `params: object` (see `pipeline-params.md`) | `[buffer]` |

**Worker-side validation (before any Mat is allocated)**

| Input | Rule | On failure |
|---|---|---|
| `width`, `height` | integers, `1..4096` | `error` (`phase:'job'`) |
| `buffer` | `ArrayBuffer` with `byteLength === width*height*4` | `error` (`phase:'job'`) |
| `params.scratches` | boolean | `error` |
| `params.denoise` | `'off'\|'low'\|'medium'\|'high'` | `error` |
| `params.sharpen` | finite number, **clamped** to `0..1.5` | `error` if not a number |
| `params.enlarge` | `1` or `2` | `error` |
| any other key | **dropped** (the page cannot override tuned/fixed params such as `maxWorkSide`) | - |
Missing keys take the pipeline defaults. The pipeline (`withParams`) validates again.

## Messages worker -> page
| `type` | Fields | When |
|---|---|---|
| `ready` | `version: string` (OpenCV version), `sr: boolean` (FSRCNN loaded **and** self-test passed), `srError?: string`, `heapBytes: number` | once, after step 4 |
| `progress` | `id`, `stage: 'detect'\|'scratches'\|'denoise'\|'sharpen'\|'enlarge'`, `fraction: 0..1` (never decreases within a job) | at each stage start, once per FSRCNN tile row (`enlarge`, 0.7 rising to 0.98), plus a **heartbeat** (last `stage`/`fraction` repeated) only when no progress was posted for 1 s, i.e. during a slow tile. Each one is a liveness signal. Consumers must accept repeats. |
| `result` | `id`, `width`, `height`, `buffer: ArrayBuffer` (RGBA, transferred), `damaged: boolean`, `scratchesPerMP: number`, `specksPerMP: number`, `enlargeMethod: 'fsrcnn-x2'\|'lanczos-x2'\|'none'`, `srError: string\|null`, `timings: object`, `heapBytes: number` | job done. `srError` is `null` unless FSRCNN threw mid-job and the stage fell back to Lanczos (`enlargeMethod: 'lanczos-x2'`); the job still succeeds. This is distinct from `ready.srError` (start-up self-test). |
| `error` | `id` (or `null` during start-up), `message: string`, `phase: 'init'\|'job'`, `heapBytes?: number` | any failure; OpenCV numeric exceptions are decoded with `cv.exceptionFromPtr` |

## Supervisor rules (`engine.js`)
- **One job at a time.** The job slot is taken synchronously in `restore()`, *before* waiting for the worker. A second `restore()` while one is pending (also in the same tick, also while OpenCV loads) rejects at once with `name === 'BusyError'`.
- **Cancel while loading** (job not yet posted): the job rejects with `AbortError`; the worker keeps loading (no restart needed).
- **Cancel while running**: the job rejects with `AbortError`, then `worker.terminate()` + a fresh worker (synchronous Wasm cannot be interrupted otherwise).
- **Timeouts** (`name === 'TimeoutError'`, then terminate + fresh worker):
  - liveness: `jobTimeoutMs` (120 s) without any message from the worker; re-armed on every `progress`;
  - hard cap: `jobMaxMs` (10 min) per job, even while progressing.
  Measured (headless Chromium, 1200x900, FSRCNN): job 8.7 s, and without the heartbeat the enlarge stage was silent for 8.2 s, so a phone ~15x slower would have hit 120 s. With the worker's per-tile heartbeat (it wraps `net.forward`) the longest silent gap is the non-SR stages (well under 1 s on desktop), so 120 s idle has a large margin.
- **Recycle** (terminate + fresh worker, `state: 'restarting'`): after any `error` with `phase:'job'`; after a `result` whose `heapBytes > heapLimitBytes` (768 MiB; the heap never shrinks, cap 1 GiB); after a worker `onerror`/`onmessageerror` once ready.
- **Settle once**: every job settles through one function; anything after the first settle (late `result` after a timeout, late `onerror` after `terminate()`) is ignored. Handlers of a terminated worker are detached first.
- Every Mat is deleted in `finally` inside the worker and inside `pipeline.js`; `heapBytes` lets tests see that the heap stops growing.
- The worker only receives pixels and only reaches `'self'` (its own CSP: `default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self'`).

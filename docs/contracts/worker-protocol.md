# Worker protocol (frozen for v1)

The page talks to one classic Web Worker, `public/js/cv-worker.js`, through `public/js/engine.js`. All OpenCV work happens in the worker; the page never touches `cv`. Owner: webassembly-expert. Consumers: frontend-engineer (`main.js`), qa-test-engineer.

## Loading
| Step | Where | Detail |
|---|---|---|
| 1 | worker | `importScripts('/vendor/opencv-4.12.0.js', '/js/pipeline.js')`, once per worker |
| 2 | worker | hardened `cvReady(cv)`: deletes the thenable `.then`, restores deep `Mat.prototype.clone = mat_clone`. Never a bare `await cv`. |
| 3 | worker | `fetch('/models/fsrcnn-x2-1.0.0.pb')` then `RestorePipeline.loadFSRCNN(cv, bytes)`. If the model fails, the worker still becomes ready with `sr: false` and enlarges with Lanczos (named honestly). |
| 4 | page | `engine.start()` waits for `ready` with a 60 s timeout, then fails once (the supervisor settles exactly once; a late `onerror` after `terminate()` is ignored). |

## Messages page -> worker
| `type` | Fields | Transfer list |
|---|---|---|
| `restore` | `id: number`, `width: number`, `height: number`, `buffer: ArrayBuffer` (RGBA, `width*height*4` bytes), `params: object` (see `pipeline-params.md`) | `[buffer]` |

## Messages worker -> page
| `type` | Fields | When |
|---|---|---|
| `ready` | `version: string` (OpenCV version), `sr: boolean` (FSRCNN loaded), `srError?: string` | once, after step 3 |
| `progress` | `id`, `stage: 'detect'\|'scratches'\|'denoise'\|'sharpen'\|'enlarge'`, `fraction: 0..1` | during a job |
| `result` | `id`, `width`, `height`, `buffer: ArrayBuffer` (RGBA, transferred), `damaged: boolean`, `scratchesPerMP: number`, `specksPerMP: number`, `enlargeMethod: 'fsrcnn-x2'\|'lanczos-x2'\|'none'`, `timings: object`, `heapBytes: number` | job done |
| `error` | `id` (or `null` during start-up), `message: string`, `phase: 'init'\|'job'` | any failure; OpenCV numeric exceptions are decoded with `cv.exceptionFromPtr` |

## Rules
- One job at a time; the page queues. Each job has a timeout (default 120 s). **Cancel** or a timeout calls `worker.terminate()` and starts a fresh worker (OpenCV loads again).
- Every Mat is deleted in `finally` inside the worker and inside `pipeline.js`; `heapBytes` lets tests see that the heap stops growing.
- The worker only receives pixels and only reaches `'self'` (its own CSP: `default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self'`).

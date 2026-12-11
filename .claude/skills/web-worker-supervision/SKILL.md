---
name: web-worker-supervision
description: "Run all OpenCV work in a classic Web Worker with a typed message protocol, a job queue, timeouts, a Cancel button via terminate(), and automatic restart. Use when touching the worker, its protocol, or anything that could freeze the page."
metadata:
  roster-id: C3
  owner: webassembly-expert
  shared-by: [frontend-engineer, opencv-js-expert]
---
# Web Worker & supervision

- Classic worker (`new Worker('/js/cv-worker.js')`) so `importScripts` works. The page never loads opencv.js.
- Protocol (freeze in `docs/contracts/worker-protocol.md`):
  - page → worker: `{type:'restore', id, bitmap, params}` (bitmap transferred)
  - worker → page: `{type:'ready', build}`, `{type:'progress', id, step, pct}`, `{type:'done', id, blob, thumb, stats}`, `{type:'error', id, message}`
- Supervisor (main thread): one job at a time (queue); per-job timeout (default 60 s) → `terminate()` + respawn + reject pending; `onerror` → respawn; `onmessageerror` → log.
- Cancel = terminate + respawn. Synchronous Wasm can't be interrupted any other way.
- The worker wraps each job in try/catch and always posts `done` or `error` (decode numeric errors with `cv.exceptionFromPtr`).

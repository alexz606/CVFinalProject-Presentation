---
name: wasm-memory-management
description: "Manage the OpenCV.js WebAssembly heap: 128 MiB start, 1 GiB ceiling, never shrinks, detached views after growth, delete() discipline, size budgets and leak detection. Use when code allocates Mats, handles big images, or memory errors appear."
metadata:
  roster-id: C2
  owner: webassembly-expert
  shared-by: [opencv-js-expert, qa-test-engineer]
---
# Wasm memory management

Facts (measured): the heap starts at 128 MiB and grows to a **1 GiB max**. It **never shrinks**. Leaked Mats are never freed by JS GC. At the cap, OpenCV throws an opaque number.

Rules:
- `track()` every allocation and delete everything in `finally` (see `docs/02` §2).
- Budget: RGBA Mat = w·h·4 bytes; the pipeline holds ~6–10 at once. Input ≤ 2000 px long side, output ≤ 4096 px.
- After any call that may grow the heap, old `mat.data` views are detached. Copy pixel data out right away.
- Leak check: run the same job 20× and compare heap size (`cv.HEAPU8?.byteLength`, if exported) or a live-Mat counter. It must stay flat.
- Reclaim memory: `worker.terminate()` + new worker (every N jobs, or when the heap > ~768 MB).
- One job at a time.

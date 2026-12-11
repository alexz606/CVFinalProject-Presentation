# Old Photo Restorer: the guide, the project's research notes (index)

This is "the guide": the research notes behind the project. The agent knowledge base is a different folder, [`../knowledge/README.md`](../knowledge/README.md).

**Use case.** A 100 % in-browser computer-vision app. The user uploads a photo or takes one with the
webcam. The app **removes scratches and noise**, **sharpens**, **enlarges** it ("super resolution"),
and saves every scan in a **library that survives a page refresh**. Built with **OpenCV.js** (OpenCV
compiled to WebAssembly) running in a **Web Worker**, stored in **IndexedDB**, and deployed on **Netlify**
as a **static site**.

## Index

| # | File | Answers |
|---|---|---|
| 1 | [01-opencv-js-functions-and-loading.md](01-opencv-js-functions-and-loading.md) | Which OpenCV.js functions we need (imread, cvtColor, GaussianBlur, Canny, findContours, approxPolyDP, getPerspectiveTransform, warpPerspective, adaptiveThreshold, imshow + inpaint, bilateralFilter, CLAHE, resize…), what is *not* in the build, the restoration pipeline, how to load opencv.js and know when it is ready |
| 2 | [02-webassembly-memory-and-web-workers.md](02-webassembly-memory-and-web-workers.md) | How WebAssembly makes it fast, why every `cv.Mat` must be `.delete()`d (measured heap behaviour), how to run everything in a Web Worker so the page never freezes |
| 3 | [03-indexeddb-storage.md](03-indexeddb-storage.md) | Storing scans (image Blobs), settings and history: schema, versions/migrations, transactions, durability, quotas, eviction, `persist()` |
| 4 | [04-netlify-deployment.md](04-netlify-deployment.md) | Serving opencv.js/Wasm from Netlify: file size, MIME types, `_headers` caching, optional COOP/COEP, verification with curl |
| 5 | [05-troubleshooting-hangs-and-devtools.md](05-troubleshooting-hangs-and-devtools.md) | Why the app can hang (stuck worker, blocked DB upgrade, memory) and how a user fixes it in Chrome DevTools (Application panel, IndexedDB, Storage, Clear site data) |
| — | [expert-roster.md](expert-roster.md) | The 12-agent team (roles, one-line jobs, shared skills matrix) that will design, build, test and deploy the app |
| — | [plan.md](plan.md) | The build plan: phases, tasks, owners, batches, gate decisions |
| — | [build-log.md](build-log.md) | Every task, hand-off and review of the build, and what was verified |
| — | [ux-flow.md](ux-flow.md) | The Restore screen's flow and states (engine, view, library, errors) |
| — | [contracts/](contracts/) | Frozen contracts: worker-protocol, storage-api, pipeline-params, design-tokens |
| — | [agent-brains.md](agent-brains.md) | Each agent's model (opus, sonnet or haiku) and why, its first name, personality and knowledge folder |

## The 12 decisions/facts every agent must know

1. **Self-host `opencv.js`** as a version-named file. **What ships: 4.12.0** as `/vendor/opencv-4.12.0.js`, taken from the npm build `@techstark/opencv-js@4.12.0-release.1`. (The research targeted 4.13.0, but the official file host is blocked in the build environment and the npm 4.12.0 build was verified instead.) The default build is a single
   ~11 MB file (Wasm base64-inlined; ~2.5 MB Brotli, ~3.5 MB gzip, measured on 4.12), single-threaded,
   no SIMD. So **no special COOP/COEP headers** are needed.
2. **Readiness:** wait with the `cvReady()` helper (doc 01). **Never write a bare `await cv`**: on
   older builds `cv` is a *thenable* Module, and awaiting it **froze the thread forever in our test**.
3. **All OpenCV work runs in a classic Web Worker** (`importScripts`). The page never loads opencv.js.
   `cv.imshow` only works on the main thread with an `HTMLCanvasElement`. In the worker use
   `OffscreenCanvas` + `cv.matFromImageData` and return PNG **Blobs**.
4. **Delete every Mat** in a `try/finally`. The Wasm heap starts at 128 MiB, grows to **1 GiB max**, and
   **never shrinks**. Leaks end in an opaque numeric exception (measured). Decode errors with
   `cv.exceptionFromPtr(e).msg`.
5. **Supervise the worker:** per-job timeout, a Cancel button, and auto-restart via `worker.terminate()`.
   Recycle the worker to reclaim memory. Cap the input (≈2000 px) and output (≈4096 px) long side.
6. **Scratch removal = mask + `cv.inpaint`** (TELEA). The mask comes from morphological top-hat/black-hat
   + threshold (+ optional thin-contour filter). `inpaint`/`bilateralFilter` need **RGB, not RGBA** (verified).
7. **`fastNlMeansDenoising`, `detailEnhance`, `createCLAHE` and `dnn_superres` are NOT in opencv.js**
   (verified). Denoise with `medianBlur` + `bilateralFilter`. Use `new cv.CLAHE(...)`. Sharpen with an
   unsharp mask (`GaussianBlur` + `addWeighted`).
8. **"Super resolution"** = `cv.resize` with `INTER_CUBIC`/`INTER_LANCZOS4` + sharpening (call it
   enlargement honestly). Learned SR via the `cv.dnn` ONNX loader is a flagged stretch goal.
9. **Webcam/angled shots:** Canny/adaptiveThreshold → findContours → approxPolyDP (4 corners) →
   getPerspectiveTransform → warpPerspective to crop and flatten the print. Webcam requires HTTPS.
10. **IndexedDB schema v2:** `scans` (metadata, indexes `createdAt`/`name`), `images` (Blobs),
    `settings`, `history` (auto-increment, index `scanId`). Use fall-through migrations on `oldVersion`,
    one atomic `readwrite` transaction per save (`durability:'strict'`), and **always** handle
    `onversionchange → db.close()` and `onblocked`.
11. **Storage:** Chrome allows up to ~60 % of disk per origin, but data is best-effort (it can be evicted;
    Safari evicts unused sites). Call `navigator.storage.persist()` from the page, show
    `estimate()`, handle `QuotaExceededError`, and offer Export.
12. **Netlify:** `_headers` with `Cache-Control: public, max-age=31536000, immutable` **only** on
    versioned files (`/vendor/*`, `/models/*`); `.wasm` → `application/wasm`; HTML/JS keep the
    revalidate default. Deploy previews are different origins, so their IndexedDB libraries are empty.

## Proposed architecture (one screen)

```
┌──────────────────────────── main thread (index.html, main.js) ────────────────────────────┐
│ Upload <input> / Webcam (getUserMedia) ──createImageBitmap──► postMessage(bitmap,[bitmap]) │
│ UI: before/after slider, progress, Cancel, Library grid (thumb Blobs → objectURLs)        │
│ IndexedDB: scans | images | settings | history     navigator.storage.estimate/persist     │
│ Worker supervisor: ready-timeout, job timeout, terminate()+respawn, one job at a time      │
└───────────────────────────────▲───────────────────────────────┬──────────────────────────┘
                     {done, blob, stats} / {progress} / {error} │ {restore, bitmap, params}
┌───────────────────────────────┴──── cv-worker.js (classic worker) ───────────────────────┐
│ importScripts('/vendor/opencv-4.12.0.js'); cv = await cvReady(cv); postMessage({ready})  │
│ OffscreenCanvas → matFromImageData → [crop/flatten] → scratch mask → inpaint → median+   │
│ bilateral → (CLAHE) → unsharp mask → resize ×2/×4 → RGBA → convertToBlob(PNG) + thumb    │
│ try/finally: delete every Mat                                                            │
└──────────────────────────────────────────────────────────────────────────────────────────┘
   Netlify static hosting (HTTPS): /index.html /js/* /vendor/opencv-4.12.0.js (immutable) /_headers
```

## How this research was done (and its limits)

- The requested official pages were read **from the source files they are generated from**, because
  the research sandbox's network blocks docs.opencv.org, developer.mozilla.org,
  developer.chrome.com, webassembly.org and docs.netlify.com:
  - OpenCV 4.13.0 tutorials and build scripts: `github.com/opencv/opencv` at tag `4.13.0`
    (`doc/js_tutorials/**`, `platforms/js/opencv_js.config.py`, `platforms/js/build_js.py`,
    `modules/js/CMakeLists.txt`, `modules/js/src/helpers.js`).
  - MDN: `github.com/mdn/content` (`files/en-us/web/api/indexeddb_api/**`, `webassembly/**`,
    `web/api/web_workers_api/**`, storage quotas, `StorageManager`, `OffscreenCanvas`, `getUserMedia`, …).
  - Chrome DevTools: `github.com/GoogleChrome/developer.chrome.com` (`site/en/docs/devtools/storage/indexeddb`,
    `progressive-web-apps`, `memory-problems`). That repo may lag the live site, so UI labels that
    may have changed are marked **[verify]**.
  - webassembly.org: `github.com/WebAssembly/website`.
- **Netlify's docs could not be read** (not on GitHub). Only the Netlify CLI deploy reference and Netlify's
  headers-parser package were verified. Netlify-specific defaults are marked **[verify]** in doc 04,
  which also gives `curl -I` checks to run against the real deploy.
- **Empirical checks** (Node 22, prebuilt opencv.js 4.12.0 and 5.0.0 from the npm mirror
  `@techstark/opencv-js`, built from the same whitelist as the official build): function availability,
  inpaint/resize timings, heap growth and ceiling, the thenable-`await` hang, error-pointer decoding,
  and RGBA rejection by inpaint/bilateralFilter. Re-check the few version-sensitive items (for example
  whether `cv.HEAPU8` is exported) against the file that ships (4.12.0; 4.13.0 was never downloaded).

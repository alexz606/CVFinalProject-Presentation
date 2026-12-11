# Example 02: the full image round trip through a worker running real opencv.js

**What good looks like** (`../../docs/03-offscreencanvas-blobs-object-urls.md`)
- The page never calls `cv.*`. It decodes with `createImageBitmap` and **transfers** the bitmap to a **classic** worker.
- The worker loads opencv.js with `importScripts`, waits with the hang-safe `cvReady`, and tracks every Mat and deletes it in `finally`. It copies pixels out of the Wasm heap, then writes them with `putImageData` on an `OffscreenCanvas` (`cv.imshow` needs a DOM canvas). It encodes with `convertToBlob({type:'image/png'})`.
- The page shows the Blob through `URL.createObjectURL`, and **revokes the previous URL** once the new image has loaded.

Files: `public/index.html`, `public/cv-worker.js`, `roundtrip.test.mjs` (headless Chromium; the cached opencv.js 4.12 is served at `/vendor/opencv.js`; needs `bash knowledge/_tools/get-opencv.sh`).

The test proves: 320×200 PNG out; the page bitmap is detached after transfer; the first object URL no longer loads after the second result; the output is grayscale with a wider value range (CLAHE ran in Wasm).

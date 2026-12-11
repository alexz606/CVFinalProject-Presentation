# Example 01: load opencv.js safely and never leak a Mat

**What good looks like**
- Wait for readiness with `cvReady()`, never a bare `await cv` (see `../../docs/01-loading-opencv-js.md`).
- Every allocation goes through `track()`, and everything is deleted in `finally`, on success **and** on throw.
- Copy pixels out of the Wasm heap (`new Uint8ClampedArray(mat.data)`) before returning.
- Decode OpenCV's numeric exceptions with `cv.exceptionFromPtr(e).msg`.

Files: `with-mats.mjs` (the pattern), `with-mats.test.mjs` (proof).
Run: `node --test knowledge/opencv-js-expert/examples/01-load-and-mat-lifecycle/` (needs `bash knowledge/_tools/get-opencv.sh`).

The test proves: readiness resolves; 200 runs of a 4-step pipeline leave **0 live Mats** and the heap does not grow; a failing call still frees its Mats; the error message is readable.

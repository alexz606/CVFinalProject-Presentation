# Example 01: a pipeline unit test with ground truth, PSNR and a leak check

**What good looks like** (`../../docs/01-node-test-runner.md`, `../../docs/03-memory-problems.md`, `../../docs/04-image-quality-psnr-ssim.md`)
- Runs in Node with **the same opencv.js** as the app.
- **Ground truth first**: a deterministic synthetic photo, damaged in a known way, with the damage **mask** kept.
- PSNR as OpenCV defines it, measured globally **and inside the mask**. The measured numbers become regression thresholds.
- A **Mat-leak detector** that wraps `cv.Mat` in a `Proxy` and counts handles that are not deleted, without trusting the code under test. It has its own test proving it catches a leak.

Files: `quality.mjs` (detector, `psnr`, `scratchedFixture`), `remove-scratches.mjs` (unit under test: top-hat → threshold → dilate → `cv.inpaint` Telea), `pipeline.test.mjs` (4 tests).

**Bug this example found:** the first fixture made its "damaged" image with `truth.clone()`, and both images came out identical. On opencv.js 4.12/5.0 `clone()` is Emscripten's *shallow* handle copy. See `knowledge/opencv-js-expert/docs/01-loading-opencv-js.md`; `cvReady` now restores the deep `mat_clone`.

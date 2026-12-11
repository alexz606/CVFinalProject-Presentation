---
name: node-unit-tests-opencv
description: "Unit-test the CV pipeline in Node with the same opencv.js: deterministic synthetic fixtures, assertions on output, Mat-leak checks, and the cvReady loader. Use when adding or changing any pipeline function."
metadata:
  roster-id: G1
  owner: qa-test-engineer
  shared-by: [opencv-js-expert, webassembly-expert]
---
# Node unit tests for the pipeline

- Runner: `node --test` (built-in). Load `public/vendor/opencv-4.13.0.js` via `require` + `cvReady()` once per file.
- Keep pipeline functions DOM-free (input Mat/ImageData → output) so the same module runs in the worker and in Node.
- Fixtures: synthetic images built with `cv.line`/`cv.circle`/noise, so results are exact. Example: a white 2 px line must have 0 residual pixels after the scratch stage.
- Leak test: run each stage 20× and assert the live-Mat counter returns to 0 (and the heap is flat where exported).
- Error test: RGBA into `inpaint` → expect the decoded message from `cv.exceptionFromPtr`.
- `npm test` runs these. CI blocks a merge on failure.

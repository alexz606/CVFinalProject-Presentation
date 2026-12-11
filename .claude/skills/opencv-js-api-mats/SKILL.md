---
name: opencv-js-api-mats
description: "OpenCV.js API and the cv.Mat model: Mat types and channels (CV_8UC4 RGBA vs RGB), constructors, matFromImageData, MatVector, delete() rules and decoding numeric exceptions. Use whenever writing or reviewing code that calls cv.*."
metadata:
  roster-id: B1
  owner: opencv-js-expert
  shared-by: [webassembly-expert, qa-test-engineer]
---
# OpenCV.js API & Mats

Reference: `docs/01-opencv-js-functions-and-loading.md`.

- Browser images are **RGBA** (`CV_8UC4`). `cv.inpaint` and `cv.bilateralFilter` **reject RGBA** → `cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB)` first.
- Create: `new cv.Mat()`, `new cv.Mat(rows, cols, type[, scalar])`, `cv.Mat.zeros/ones/eye`, `cv.matFromArray(r, c, type, arr)`, `cv.matFromImageData(imgData)`.
- Copy: `clone()`, `copyTo(dst, mask)`, `convertTo(dst, rtype, alpha, beta)`.
- `MatVector`: `push_back`, `get(i)` (returns a Mat you must delete), `size()`.
- **Delete**: every `cv.Mat`, `cv.MatVector`, `vec.get(i)`, `getStructuringElement`, `getPerspectiveTransform`, `matFromArray`, `cv.CLAHE`, dnn `Net`. Plain values (`cv.Point/Size/Scalar/Rect`) need no delete.
- Pattern: track every allocation and delete in `finally`.
- Errors are thrown as **numbers**: `typeof e === 'number' ? cv.exceptionFromPtr(e).msg : String(e)`.
- `mat.data` is a view into the Wasm heap. Copy it (`new Uint8ClampedArray(mat.data)`) before the next cv call.
- `cv.imshow` only accepts an HTMLCanvasElement (main thread). In the worker use ImageData/OffscreenCanvas.

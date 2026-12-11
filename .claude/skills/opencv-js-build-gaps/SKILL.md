---
name: opencv-js-build-gaps
description: "Know what the prebuilt opencv.js does NOT contain (fastNlMeansDenoising, detailEnhance, createCLAHE, dnn_superres) and pick substitutes, including optional cv.dnn ONNX super-resolution. Use before relying on any OpenCV function in the browser."
metadata:
  roster-id: B4
  owner: opencv-js-expert
  shared-by: [webassembly-expert]
---
# opencv.js build gaps & substitutes

Verified missing in the prebuilt build → substitute:
| Missing | Use instead |
|---|---|
| `fastNlMeansDenoising(Colored)` | `medianBlur` + `bilateralFilter` |
| `detailEnhance`, `edgePreservingFilter` | unsharp mask |
| `createCLAHE` | `new cv.CLAHE(clip, size)` |
| `dnn_superres` (contrib) | `cv.resize` Lanczos + sharpen; optional dnn below |

Check before use: `typeof cv.fnName === 'function'`. The whitelist is `platforms/js/opencv_js.config.py`.

Optional learned SR (feature flag, fall back on any error):
- `cv.FS_createDataFile('/', 'sr.onnx', new Uint8Array(buf), true, false, false)`
- `net = cv.readNetFromONNX('sr.onnx')`; `blob = cv.blobFromImage(…)`; `net.setInput(blob)`; `out = net.forward()`.
- Only small models (ESPCN/FSRCNN class). Test operator support. Delete `net`, `blob`, `out`.
- Label it honestly in the UI. Plain interpolation is "Enlarge", not "AI super resolution".

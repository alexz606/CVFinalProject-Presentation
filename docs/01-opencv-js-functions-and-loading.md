# 01 — OpenCV.js: loading it, knowing when it is ready, and the functions the Old Photo Restorer needs

> Sources (official): OpenCV 4.13.0 docs, read from the files they are generated from in `opencv/opencv` at tag `4.13.0`:
> `doc/js_tutorials/js_setup/js_usage` ("Using OpenCV.js"), `js_setup/js_setup` ("Build OpenCV.js"),
> `js_core/js_basic_ops`, `js_imgproc/*` (colorspaces, filtering, canny, thresholding, geometric
> transformations, contours, morphology, histogram equalization), `js_gui/js_image_display`,
> plus `platforms/js/opencv_js.config.py` (the list of functions compiled into opencv.js),
> `platforms/js/build_js.py`, `modules/js/CMakeLists.txt` and `modules/js/src/helpers.js`.
> Published pages: https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
>
> **Checked by running it:** every function below was called in Node against the prebuilt
> `opencv.js` 4.12.0 build (npm `@techstark/opencv-js@4.12.0-release.1`, built from the same
> whitelist). Results are marked ✅ (exists and works) or ❌ (not in the build).

---

## 1. Getting opencv.js

From "Using OpenCV.js":

- Prebuilt copy: `opencv-{VERSION}-docs.zip` in each GitHub release, or
  `https://docs.opencv.org/{VERSION}/opencv.js` (for example `https://docs.opencv.org/4.13.0/opencv.js`).
- Or build it yourself with Emscripten: `emcmake python ./opencv/platforms/js/build_js.py build_js`.

**Decision for this project:** download `opencv.js` 4.13.0 once and **self-host it** from our own Netlify
site (see `04-netlify-deployment.md`). Do not hot-link docs.opencv.org at runtime: it is a third
party, it is not a CDN with a service-level agreement, and a version-pinned file we own can be cached
forever.

**What the default build contains (from `build_js.py` / `CMakeLists.txt`)**

| Setting | Default prebuilt value | What it means for us |
|---|---|---|
| `-s WASM=1` | WebAssembly | Fast. asm.js only with `--disable_wasm`. |
| `-s SINGLE_FILE=1` | wasm is **base64-embedded inside opencv.js** | One file, no separate `.wasm` request; ~33 % bigger than raw wasm. `--disable_single_file` writes a separate `opencv.wasm`. |
| `-s USE_PTHREADS=0` | **single-threaded** | No `SharedArrayBuffer`, so **no COOP/COEP headers needed**. `--threads` changes that. |
| SIMD (`-msimd128`) | off | `--simd` turns it on. |
| `-s TOTAL_MEMORY=128MB -s WASM_MEM_MAX=1GB -s ALLOW_MEMORY_GROWTH=1` | heap starts at 128 MiB, can grow to 1 GiB | Hard ceiling for all live Mats together (see doc 02). |
| `-s MODULARIZE=1 -s EXPORT_NAME='cv'` | `cv` is a factory; the global `cv` is a **Promise** in current builds, and a *thenable* Module object in some older ones | Wait for it with the `cvReady` helper (below), never with a bare `await cv`. |
| UMD wrapper (`make_umd.py`) | sets `root.cv` for window **and** for workers (`typeof importScripts === 'function'`) | `importScripts('opencv.js')` works inside a classic Web Worker. |

Measured file sizes (prebuilt single-file builds, npm mirror):

| Build | Raw | gzip -9 | Brotli q11 |
|---|---|---|---|
| 4.12.0 | 10.9 MB | 3.5 MB | 2.5 MB |
| 5.0.0 | 13.3 MB | 3.8 MB | 2.7 MB |

Expect 4.13.0 to be in the same ~11 MB raw / ~2.5–3.5 MB compressed range.

## 2. Loading it and knowing when it is ready

The official page shows three generations of the "ready" signal. Handle all three:

```html
<!-- async so it never blocks first paint -->
<script async src="opencv.js" onload="onOpenCvReady();" type="text/javascript"></script>
```

```js
// From the official tutorial: "The promise-typed cv object should be unwrapped with await"
cv = (cv instanceof Promise) ? await cv : cv;
```

```html
<!-- Older pattern from the same page: an Emscripten Module object defined BEFORE the script -->
<script>
var Module = {
  onRuntimeInitialized() { document.getElementById('status').innerHTML = 'OpenCV.js is ready.'; }
};
</script>
<script async src="opencv.js" type="text/javascript"></script>
```

The robust loader the OpenCV docs use themselves (`js_assets/utils.js`, `loadOpenCv`), condensed:

```js
function loadOpenCv(url) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.async = true; s.src = url;
    s.onerror = () => reject(new Error('Failed to load ' + url));
    s.onload = async () => {
      if (cv.getBuildInformation) return resolve(cv);            // already initialized
      if (cv instanceof Promise) { cv = await cv; return resolve(cv); } // MODULARIZE build (current)
      cv['onRuntimeInitialized'] = () => resolve(cv);            // old non-modular build
    };
    document.head.appendChild(s);
  });
}
```

**Ready = `typeof cv.Mat === 'function'`** (or `cv.getBuildInformation` exists). Always wait for
this before calling any `cv.*`. In this project the wait happens **inside the worker** (doc 02), and
the worker posts `{type:'ready'}` to the page, which then enables the "Restore" button.

### ⚠️ Verified trap: never write a bare `await cv`

We tested what `cv` is right after the script runs, in two real builds:

| Build | `cv instanceof Promise` | `typeof cv.then` | `cv.Mat` before init |
|---|---|---|---|
| 4.12.0 | **false**: it is the Emscripten Module object | `function` (a *thenable*) | `undefined` |
| 5.0.0 | **true** | `function` | `undefined` |

On the 4.12 build, a bare `await cv` (or `Promise.resolve(cv)`, or returning `cv` from an async function
or `.then`) **spins forever in a microtask loop and freezes the thread**. Even an 8-second
`setTimeout` watchdog never fired. That is exactly the "stuck worker" in doc 05. The official
snippet is safe only because it awaits *only* `if (cv instanceof Promise)`. Use this helper, which we
tested on both builds:

```js
// Works for: Promise builds, thenable-Module builds, and already-initialized cv.
function cvReady(cv) {
  return new Promise((resolve, reject) => {
    const done = (m) => { if (typeof m.then === 'function') delete m.then; resolve(m); };
    if (cv instanceof Promise) return cv.then(done, reject);   // MODULARIZE build (4.13 / 5.x)
    if (typeof cv.Mat === 'function') return done(cv);          // already initialized
    cv.onRuntimeInitialized = () => done(cv);                   // older thenable Module build
  });
}
// worker: importScripts('/vendor/opencv-4.13.0.js'); self.cv = await cvReady(self.cv);
```

Pair it with a **timeout** on the page side (for example 30 s → show "OpenCV failed to load, Retry").

### OpenCV errors arrive as numbers

When a C++ assertion fails, opencv.js throws a **number** (a pointer to the C++ exception), not an
`Error`. Turn it into text with `cv.exceptionFromPtr(err).msg` (verified present):

```js
try { cv.inpaint(rgba, mask, dst, 3, cv.INPAINT_TELEA); }
catch (e) { const msg = typeof e === 'number' ? cv.exceptionFromPtr(e).msg : String(e); }
// -> "OpenCV(4.12.0) .../inpaint.cpp:710: error: (-210:Unsupported format or combination of formats) 8-bit, 16-bit u..."
```

Verified: `cv.inpaint` and `cv.bilateralFilter` **reject 4-channel RGBA input**, so `cvtColor(..., COLOR_RGBA2RGB)` first.

## 3. Core object model (from "Basic Operations on Images")

```js
let mat = new cv.Mat();                          // empty
let mat = new cv.Mat(rows, cols, type);          // e.g. cv.CV_8UC4
let mat = new cv.Mat(rows, cols, type, new cv.Scalar(0,0,0,255));
let mat = cv.Mat.zeros(rows, cols, type);        // also ones, eye
let mat = cv.matFromArray(rows, cols, type, array);
let mat = cv.matFromImageData(imgData);          // ImageData -> CV_8UC4 (RGBA)
let dst = src.clone();  src.copyTo(dst, mask);  src.convertTo(dst, rtype, alpha, beta);
let vec = new cv.MatVector(); vec.push_back(mat); let m = vec.get(0);
```

Properties: `rows`, `cols`, `size()`, `type()`, `channels()`, `depth()`, `isContinuous()`,
`data` (Uint8Array view), `data32F`, `data64F`, etc. The docs note: *"src.type() is very important
while debugging because a large number of errors in OpenCV.js code are caused by invalid data type."*

**Delete rule (official notes, repeated on several pages):**
- "You have to call delete method of cv.Mat to free memory allocated in Emscripten's heap."
- "Don't forget to delete cv.Mat, cv.MatVector and cnt (the Mat you get from MatVector)."
- `cv.CLAHE`: "Don't forget to delete CLAHE!"
Anything created with `new cv.X(...)` or returned as a Mat (e.g. `getPerspectiveTransform`,
`getStructuringElement`, `vec.get(i)`) must be `.delete()`d. `cv.Point`, `cv.Size`, `cv.Scalar`,
`cv.Rect` are plain JS values and need no delete.

## 4. Image in / image out

| Function | Signature | Notes |
|---|---|---|
| `cv.imread` | `cv.imread(imageSource)` → `CV_8UC4` Mat | `imageSource` = `<img>`, `<canvas>`, an element id, **or an `OffscreenCanvas`** (verified in `helpers.js`) → works in a worker if you hand it an OffscreenCanvas. Pixel order is **RGBA**. |
| `cv.imshow` | `cv.imshow(canvasSource, mat)` | **Only accepts an `HTMLCanvasElement`** (helpers.js throws otherwise) → **main thread only**. Converts any depth to 8-bit and gray/RGB to RGBA. |
| `cv.matFromImageData` | `cv.matFromImageData(imageData)` | The worker-safe input path. |
| Mat → ImageData | `new ImageData(new Uint8ClampedArray(mat.data), mat.cols, mat.rows)` | Mat must be `CV_8UC4` and continuous. **Copy** (`new Uint8ClampedArray(...)` / `.slice()`) because `mat.data` is a view into the wasm heap, which is detached when the heap grows. |

Worker pattern (no DOM): main thread `createImageBitmap(file)` → transfer to worker → draw on
`OffscreenCanvas` → `getImageData` → `cv.matFromImageData`. Output: Mat → `ImageData` →
`OffscreenCanvas.putImageData` → `canvas.convertToBlob({type:'image/png'})` → post the Blob back.

## 5. The functions the user listed

All signatures are verbatim from the 4.13.0 JS tutorials.

| Function | JS signature | Use in this app |
|---|---|---|
| `cv.imread` / `cv.imshow` | see section 4, "Image in / image out" | load / preview |
| `cv.cvtColor` | `cv.cvtColor(src, dst, code, dstCn = 0)` | `COLOR_RGBA2RGB` (inpaint needs 1 or 3 channels), `COLOR_RGBA2GRAY`, `COLOR_RGB2Lab` (sharpen/CLAHE on L only), back to `RGBA` |
| `cv.GaussianBlur` | `cv.GaussianBlur(src, dst, ksize, sigmaX, sigmaY = 0, borderType = cv.BORDER_DEFAULT)` | pre-blur before Canny; the blur half of an **unsharp mask** |
| `cv.Canny` | `cv.Canny(image, edges, threshold1, threshold2, apertureSize = 3, L2gradient = false)` | edges of the photo inside a webcam shot (auto-crop) |
| `cv.findContours` | `cv.findContours(image, contours, hierarchy, mode, method, offset = new cv.Point(0, 0))` — `image` is 8-bit single channel, non-zero = 1 | find the photo outline; also find long thin "scratch" blobs |
| `cv.approxPolyDP` | `cv.approxPolyDP(curve, approxCurve, epsilon, closed)` | reduce the biggest contour to 4 corners (`epsilon ≈ 0.02 * cv.arcLength(cnt, true)`) |
| `cv.getPerspectiveTransform` | `cv.getPerspectiveTransform(src, dst)` — 4 points each, `CV_32FC2` via `cv.matFromArray(4, 1, cv.CV_32FC2, [...])` | 3×3 homography from the 4 corners to a flat rectangle |
| `cv.warpPerspective` | `cv.warpPerspective(src, dst, M, dsize, flags = cv.INTER_LINEAR, borderMode = cv.BORDER_CONSTANT, borderValue = new cv.Scalar())` | de-skew / flatten a photo shot at an angle |
| `cv.adaptiveThreshold` | `cv.adaptiveThreshold(src, dst, maxValue, adaptiveMethod, thresholdType, blockSize, C)` — 8-bit single channel; method `cv.ADAPTIVE_THRESH_MEAN_C` / `cv.ADAPTIVE_THRESH_GAUSSIAN_C`; type `THRESH_BINARY(_INV)`; blockSize odd | robust binarisation under uneven lighting → scratch/dust mask candidates, and a fallback edge map for corner detection |

Other functions we need (all verified present ✅):

| Function | Signature | Use |
|---|---|---|
| `cv.medianBlur` | `cv.medianBlur(src, dst, ksize)` (ksize odd > 1) | salt-and-pepper noise / dust specks |
| `cv.bilateralFilter` | `cv.bilateralFilter(src, dst, d, sigmaColor, sigmaSpace, borderType)` — 8-bit or float, **1 or 3 channels** | edge-preserving denoise (film grain) |
| `cv.morphologyEx` | `cv.morphologyEx(src, dst, op, kernel, anchor, iterations, borderType, borderValue)` | `cv.MORPH_TOPHAT` (bright scratches) / `cv.MORPH_BLACKHAT` (dark scratches) → scratch mask; `MORPH_DILATE` to grow the mask |
| `cv.getStructuringElement` | `cv.getStructuringElement(shape, ksize, anchor)` | kernel for the above (delete it) |
| `cv.threshold` | `cv.threshold(src, dst, thresh, maxval, type)` (+ `cv.THRESH_OTSU` on 1-channel) | binarise the top-hat result |
| **`cv.inpaint`** ✅ | `cv.inpaint(src, inpaintMask, dst, inpaintRadius, flags)` — `cv.INPAINT_TELEA` / `cv.INPAINT_NS`; src 8-bit **1 or 3 channel**; mask 8-bit 1 channel, non-zero = repair | **the scratch remover** (from the `photo` module whitelist) |
| `cv.CLAHE` ✅ | `new cv.CLAHE(clipLimit = 40, tileGridSize = new cv.Size(8, 8))`, then `clahe.apply(src, dst)`, then `clahe.delete()` | bring back faded contrast on the L channel. Note: `cv.createCLAHE` is **not** exported ❌, use the constructor. |
| `cv.equalizeHist` | `cv.equalizeHist(src, dst)` (8-bit 1-channel) | simpler contrast fix |
| `cv.addWeighted` | `cv.addWeighted(src1, alpha, src2, beta, gamma, dst)` | unsharp mask: `sharp = 1.5*img − 0.5*blur` |
| `cv.filter2D` | `cv.filter2D(src, dst, ddepth, kernel, anchor, delta, borderType)` | alternative sharpen kernel `[0,-1,0,-1,5,-1,0,-1,0]` |
| `cv.resize` | `cv.resize(src, dst, dsize, fx = 0, fy = 0, interpolation = cv.INTER_LINEAR)` | upscaling. Docs: "Preferable interpolation methods are cv.INTER_AREA for shrinking and cv.INTER_CUBIC (slow) & cv.INTER_LINEAR for zooming". `cv.INTER_LANCZOS4` ✅ also exists. |
| `cv.arcLength`, `cv.contourArea`, `cv.minAreaRect`, `cv.boundingRect` | see contour-features page | pick the largest 4-point contour; reject scratch candidates that are not long and thin |
| `cv.split` / `cv.merge` | core | work on L of Lab, or per channel |

**Not in the default opencv.js build ❌ (verified)**

| Missing | Why it matters | Replacement |
|---|---|---|
| `cv.fastNlMeansDenoising` / `...Colored` | the classic "photo denoise" call is **not** whitelisted (`photo` module only exposes `inpaint` + HDR functions) | `bilateralFilter` + `medianBlur`; or a custom build adding it to `opencv_js.config.py` |
| `cv.detailEnhance`, `edgePreservingFilter` | not whitelisted | unsharp mask |
| `dnn_superres` (contrib) | contrib is not in the prebuilt build | see §7 |
| `cv.createCLAHE` | not exported | `new cv.CLAHE(...)` |

## 6. Restoration pipeline (reference design for the agents)

All of this runs **in the worker**, with one `try { ... } finally { delete everything }` (doc 02).

1. **Input:** `ImageData` → `cv.matFromImageData` → `CV_8UC4`. Downscale with `INTER_AREA` if the long
   side is over ~2000 px (memory budget, doc 02).
2. **(Optional, webcam/angled shots) Auto-crop & flatten:** gray → `GaussianBlur(5×5)` → `Canny(50,150)`
   (fallback: `adaptiveThreshold`) → `findContours(RETR_EXTERNAL, CHAIN_APPROX_SIMPLE)` → largest contour →
   `approxPolyDP(0.02·arcLength)`; if 4 points and area > 20 % of the frame → order the corners
   (TL, TR, BR, BL) → `getPerspectiveTransform` → `warpPerspective`. Otherwise skip.
3. **Scratch & dust removal:** gray → `morphologyEx(MORPH_TOPHAT)` (white scratches) and
   `MORPH_BLACKHAT` (dark scratches) with a ~9–15 px rect kernel → `threshold` (or Otsu) →
   optionally keep only long, thin components (`findContours` + `minAreaRect` aspect ratio > 5) →
   `dilate` the mask 1–2 px → `cvtColor(RGBA2RGB)` → `inpaint(rgb, mask, out, 3, INPAINT_TELEA)`.
   Verified: a 2 px white line on an 800×600 image was removed completely in ~16 ms (Node, single thread).
4. **Noise:** `medianBlur(3)` for specks, then `bilateralFilter(d=7–9, sigmaColor=50–75, sigmaSpace=50–75)`.
5. **Contrast (optional):** `RGB2Lab` → `split` → `CLAHE(clip 2–3, 8×8)` on L → `merge` → `Lab2RGB`.
6. **Sharpen:** unsharp mask: `GaussianBlur(σ≈1–2)` then `addWeighted(img, 1+a, blur, −a, 0)` with a ≈ 0.5–1.0.
7. **Upscale ("super resolution"):** see §7. Then convert to RGBA → ImageData → PNG Blob.

Every step should be a pure function `(Mat in) → Mat out` with its parameters stored in the scan
record, so the app can re-run or explain the result (and the history store logs them, doc 03).

## 7. "Super resolution": what is realistic in OpenCV.js

- **Classical (default, always works):** `cv.resize(..., cv.INTER_CUBIC or cv.INTER_LANCZOS4)` ×2/×4,
  followed by the unsharp mask. Strictly speaking this is **interpolation, not learned super-resolution**;
  present it honestly in the report/UI ("Enlarge ×2 (Lanczos + sharpen)"). Measured: 800×600 → 1600×1200
  Lanczos in ~35 ms.
- **Learned SR (optional, experimental):** the `dnn` module **is** in the prebuilt build
  (`readNet`, `readNetFromONNX`, `readNetFromTensorflow`, `blobFromImage`, `Net.setInput`, `Net.forward` ✅).
  Small SR CNNs (ESPCN / FSRCNN class, tens to hundreds of KB) can be loaded with
  `cv.readNetFromONNX` / `readNetFromTensorflow` after writing the model bytes into Emscripten's
  virtual FS (`cv.FS_createDataFile('/', 'sr.onnx', bytes, true, false, false)`). The `dnn_superres`
  convenience class is contrib-only and **not** available. Model operator support in the wasm DNN
  backend must be tested per model. Treat this as a stretch goal behind a feature flag and fall back
  to Lanczos on any error.
- **Memory guard:** ×4 on a 2000×1500 input = 8000×6000 RGBA = **192 MB for one Mat**. Cap the output
  long side (e.g. 4096 px) and pick the scale from that cap. The heap ceiling is 1 GiB (doc 02).

## 8. Small snippets copied from the official examples

```js
// Perspective warp (official js_geometric_transformations_warpPerspective example)
let srcTri = cv.matFromArray(4, 1, cv.CV_32FC2, [56, 65, 368, 52, 28, 387, 389, 390]);
let dstTri = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, 300, 0, 0, 300, 300, 300]);
let M = cv.getPerspectiveTransform(srcTri, dstTri);
cv.warpPerspective(src, dst, M, dsize, cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar());
src.delete(); dst.delete(); M.delete(); srcTri.delete(); dstTri.delete();
```

```js
// Contours + approxPolyDP (official js_contour_features_approxPolyDP example, trimmed)
let contours = new cv.MatVector(); let hierarchy = new cv.Mat();
cv.findContours(src, contours, hierarchy, cv.RETR_CCOMP, cv.CHAIN_APPROX_SIMPLE);
for (let i = 0; i < contours.size(); ++i) {
  let tmp = new cv.Mat(); let cnt = contours.get(i);
  cv.approxPolyDP(cnt, tmp, 3, true);
  /* use tmp */ cnt.delete(); tmp.delete();
}
contours.delete(); hierarchy.delete();
```

```js
// Adaptive threshold (official example)
cv.cvtColor(src, src, cv.COLOR_RGBA2GRAY, 0);
cv.adaptiveThreshold(src, dst, 200, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, 3, 2);
```

## 9. Webcam capture

`navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })` (MDN). It works only in
a **secure context** (HTTPS or localhost; Netlify serves HTTPS). Errors to handle: `NotAllowedError`
(user denied permission, or an insecure page), `NotFoundError` (no camera), `NotReadableError` (camera busy).
Take one frame with `createImageBitmap(videoElement)` and send that bitmap to the worker. The official
`cv.VideoCapture(videoElement)` also exists, but it needs the DOM `<video>`, so it only runs on the main thread.
Stop the tracks (`stream.getTracks().forEach(t => t.stop())`) after capture.

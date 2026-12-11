# Smoothing, morphology, CLAHE, and what the build contains

> **Source (official):** OpenCV 4.13.0 documentation, page `tutorial_js_filtering, tutorial_js_morphological_ops, tutorial_js_histogram_equalization`, reached from the OpenCV.js tutorials index https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
> **Read from (the file docs.opencv.org is generated from):** https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_imgproc/js_filtering/js_filtering.markdown
> **Also:** https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_imgproc/js_morphological_ops/js_morphological_ops.markdown, https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_imgproc/js_histograms/js_histogram_equalization/js_histogram_equalization.markdown, and the build whitelist https://github.com/opencv/opencv/blob/4.13.0/platforms/js/opencv_js.config.py
> **Retrieved:** 2026-12-11. Quotes are verbatim; anything marked *Note (ours)* is our addition, verified by running code.


## Smoothing (signatures verbatim)
- `cv.GaussianBlur(src, dst, ksize, sigmaX, sigmaY = 0, borderType = cv.BORDER_DEFAULT)`
- `cv.medianBlur(src, dst, ksize)`: "ksize: aperture linear size; it must be odd and greater than 1". "The median filter uses cv.BORDER_REPLICATE internally."
- `cv.bilateralFilter(src, dst, d, sigmaColor, sigmaSpace, borderType = cv.BORDER_DEFAULT)`: "source 8-bit or floating-point, 1-channel or 3-channel image." "highly effective in noise removal while keeping edges sharp."
- `cv.filter2D(src, dst, ddepth, kernel, anchor = new cv.Point(-1, -1), delta = 0, borderType = cv.BORDER_DEFAULT)`

## Morphology
- `cv.erode`/`cv.dilate(src, dst, kernel, anchor, iterations = 1, borderType = cv.BORDER_CONSTANT, borderValue = cv.morphologyDefaultBorderValue())`
- `cv.morphologyEx(src, dst, op, kernel, …)` with `cv.MORPH_OPEN`, `MORPH_CLOSE`, `MORPH_GRADIENT`, `MORPH_TOPHAT`, `MORPH_BLACKHAT`.
- `cv.getStructuringElement(shape, ksize, anchor)` with `cv.MORPH_RECT`, `MORPH_ELLIPSE`, `MORPH_CROSS`.

## Contrast
- `cv.equalizeHist(src, dst)` (8-bit single channel).
- `let clahe = new cv.CLAHE(clipLimit = 40, tileGridSize = new cv.Size(8, 8)); clahe.apply(src, dst);` "@note Don't forget to delete CLAHE!"

## What is (not) compiled into opencv.js (`opencv_js.config.py`)
- The `photo` module exposes only `inpaint` + HDR functions (`createAlignMTB`, `createMerge*`, `createTonemap*`). **No `fastNlMeansDenoising*`, no `detailEnhance`.**
- `dnn` exposes `readNet*`, `readNetFromONNX`, `blobFromImage`, and `Net.setInput/forward`. Contrib (`dnn_superres`) is not built.
- Note (ours, verified by calling them): `cv.inpaint` ✅, `cv.CLAHE` ✅, `cv.createCLAHE` ❌, `cv.fastNlMeansDenoisingColored` ❌. `cv.inpaint` and `cv.bilateralFilter` reject 4-channel input, so convert `RGBA2RGB` first.

# Thresholding and adaptiveThreshold

> **Source (official):** OpenCV 4.13.0 documentation, page `tutorial_js_thresholding`, reached from the OpenCV.js tutorials index https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
> **Read from (the file docs.opencv.org is generated from):** https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_imgproc/js_thresholding/js_thresholding.markdown
> **Also:** official example https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_assets/js_thresholding_adaptiveThreshold.html
> **Retrieved:** 2026-12-11. Quotes are verbatim; anything marked *Note (ours)* is our addition, verified by running code.


- Global: `cv.threshold(src, dst, thresh, maxval, type)` with `cv.THRESH_BINARY`, `_INV`, `TRUNC`, `TOZERO`, `OTSU`, `TRIANGLE`. "Input image should be single channel only in case of cv.THRESH_OTSU or cv.THRESH_TRIANGLE flags."
- Why adaptive: "…a global value as threshold value … may not be good in all the conditions where image has different lighting conditions in different areas. In that case, we go for adaptive thresholding … we get different thresholds for different regions of the same image and it gives us better results for images with varying illumination."
- `cv.adaptiveThreshold(src, dst, maxValue, adaptiveMethod, thresholdType, blockSize, C)`
  - src: "source 8-bit single-channel image."
  - adaptiveMethod: `cv.ADAPTIVE_THRESH_MEAN_C` or `cv.ADAPTIVE_THRESH_GAUSSIAN_C`.
  - thresholdType: "must be either cv.THRESH_BINARY or cv.THRESH_BINARY_INV."
  - blockSize: "size of a pixel neighborhood that is used to calculate a threshold value for the pixel: 3, 5, 7, and so on."
  - C: "constant subtracted from the mean or weighted mean … Normally, it is positive but may be zero or negative as well."
- Official example: `cv.cvtColor(src, src, cv.COLOR_RGBA2GRAY, 0); cv.adaptiveThreshold(src, dst, 200, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, 3, 2);`

**Use in this app:** a fallback edge map for auto-crop under uneven lighting, and dust/scratch candidate masks. Proven in `examples/03-adaptive-vs-global-threshold`: with a light gradient across the image, a global threshold loses half the marks and adaptive keeps them all.

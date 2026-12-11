# Canny edge detection

> **Source (official):** OpenCV 4.13.0 documentation, page `tutorial_js_canny`, reached from the OpenCV.js tutorials index https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
> **Read from (the file docs.opencv.org is generated from):** https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_imgproc/js_canny/js_canny.markdown
> **Retrieved:** 2026-12-11. Quotes are verbatim; anything marked *Note (ours)* is our addition, verified by running code.


**Signature:** `cv.Canny(image, edges, threshold1, threshold2, apertureSize = 3, L2gradient = false)`
- `image`: "8-bit input image." `edges`: "output edge map; single channels 8-bit image, which has the same size as image."
- `threshold1`/`threshold2`: "first/second threshold for the hysteresis procedure."
- `apertureSize`: "aperture size for the Sobel operator." `L2gradient`: if true uses √(Gx²+Gy²), "otherwise it uses … |Gx| + |Gy|".

**The four stages (from the page):**
1. Noise reduction: "remove the noise in the image with a 5x5 Gaussian filter."
2. Intensity gradient with Sobel in x and y. "Gradient direction is always perpendicular to edges."
3. Non-maximum suppression: each pixel is kept only if it is "a local maximum in its neighborhood in the direction of gradient".
4. Hysteresis: "Any edges with intensity gradient more than maxVal are sure to be edges and those below minVal are sure to be non-edges, so discarded. Those who lie between these two thresholds are classified edges or non-edges based on their connectivity." "…it is very important that we have to select minVal and maxVal accordingly…"

**Official usage pattern:**
```js
let src = cv.imread('canvasInput');
let dst = new cv.Mat();
cv.cvtColor(src, src, cv.COLOR_RGB2GRAY, 0);
cv.Canny(src, dst, 50, 100, 3, false);
cv.imshow('canvasOutput', dst);
src.delete(); dst.delete();
```

**Use in this app:** find the edges of a print photographed by the webcam (gray → GaussianBlur 5×5 → Canny 50/150), then contours (note 05). Proven in `examples/02-document-quad-warp`.

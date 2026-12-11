# Contours: findContours, contour features, approxPolyDP

> **Source (official):** OpenCV 4.13.0 documentation, page `tutorial_js_contours_begin and tutorial_js_contour_features`, reached from the OpenCV.js tutorials index https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
> **Read from (the file docs.opencv.org is generated from):** https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_imgproc/js_contours/js_contours_begin/js_contours_begin.markdown
> **Also:** https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_imgproc/js_contours/js_contour_features/js_contour_features.markdown and the official examples https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_assets/js_contours_begin_contours.html, https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_assets/js_contour_features_approxPolyDP.html
> **Retrieved:** 2026-12-11. Quotes are verbatim; anything marked *Note (ours)* is our addition, verified by running code.


## What contours are
"Contours can be explained simply as a curve joining all the continuous points (along the boundary), having same color or intensity." "For better accuracy, use binary images. So before finding contours, apply threshold or canny edge detection."

## findContours
`cv.findContours(image, contours, hierarchy, mode, method, offset = new cv.Point(0, 0))`
- image: "source, an 8-bit single-channel image. Non-zero pixels are treated as 1's. Zero pixels remain 0's, so the image is treated as binary."
- contours: a `cv.MatVector`. hierarchy: a `cv.Mat`. mode: `cv.RETR_EXTERNAL`, `cv.RETR_LIST`, `cv.RETR_CCOMP`, `cv.RETR_TREE`.
- method: `cv.CHAIN_APPROX_NONE` stores all boundary points; `cv.CHAIN_APPROX_SIMPLE` "removes all redundant points and compresses the contour, thereby saving memory."

## Features (contour features page)
- `cv.contourArea(contour, oriented = false)`; `cv.arcLength(curve, closed)`.
- `cv.approxPolyDP(curve, approxCurve, epsilon, closed)`: "It is an implementation of Douglas-Peucker algorithm." "epsilon: … the maximum distance between the original curve and its approximation."
- Also `cv.boundingRect`, `cv.minAreaRect`, `cv.convexHull`, `cv.isContourConvex`, `cv.moments`.

## Official approxPolyDP loop (trimmed, verbatim calls)
```js
let contours = new cv.MatVector(); let hierarchy = new cv.Mat(); let poly = new cv.MatVector();
cv.findContours(src, contours, hierarchy, cv.RETR_CCOMP, cv.CHAIN_APPROX_SIMPLE);
for (let i = 0; i < contours.size(); ++i) {
  let tmp = new cv.Mat(); let cnt = contours.get(i);
  cv.approxPolyDP(cnt, tmp, 3, true);
  poly.push_back(tmp);
  cnt.delete(); tmp.delete();
}
/* … */ hierarchy.delete(); contours.delete(); poly.delete();
```

## Use in this app
Largest external contour → `approxPolyDP(cnt, approx, 0.02 * cv.arcLength(cnt, true), true)` → if it has 4 points, that is the photo's outline. Read the points from `approx.data32S` (x0,y0,x1,y1,…).

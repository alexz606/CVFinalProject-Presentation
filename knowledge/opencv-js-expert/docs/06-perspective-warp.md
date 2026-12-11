# Geometric transformations and the perspective warp

> **Source (official):** OpenCV 4.13.0 documentation, page `tutorial_js_geometric_transformations`, reached from the OpenCV.js tutorials index https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
> **Read from (the file docs.opencv.org is generated from):** https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_imgproc/js_geometric_transformations/js_geometric_transformations.markdown
> **Also:** official example https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_assets/js_geometric_transformations_warpPerspective.html
> **Retrieved:** 2026-12-11. Quotes are verbatim; anything marked *Note (ours)* is our addition, verified by running code.


- `cv.resize(src, dst, dsize, fx = 0, fy = 0, interpolation = cv.INTER_LINEAR)`. "Preferable interpolation methods are cv.INTER_AREA for shrinking and cv.INTER_CUBIC (slow) & cv.INTER_LINEAR for zooming."
- "For perspective transformation, you need a 3x3 transformation matrix. Straight lines will remain straight even after the transformation. To find this transformation matrix, you need 4 points on the input image and corresponding points on the output image. Among these 4 points, 3 of them should not be collinear."
- `cv.getPerspectiveTransform(src, dst)`: "coordinates of quadrangle vertices in the source image / … destination image."
- `cv.warpPerspective(src, dst, M, dsize, flags = cv.INTER_LINEAR, borderMode = cv.BORDER_CONSTANT, borderValue = new cv.Scalar())`. M is a "3 × 3 transformation matrix (cv.CV_64FC1 type)".

**Official example (verbatim):**
```js
let src = cv.imread('canvasInput');
let dst = new cv.Mat();
let dsize = new cv.Size(src.rows, src.cols);
let srcTri = cv.matFromArray(4, 1, cv.CV_32FC2, [56, 65, 368, 52, 28, 387, 389, 390]);
let dstTri = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, 300, 0, 0, 300, 300, 300]);
let M = cv.getPerspectiveTransform(srcTri, dstTri);
cv.warpPerspective(src, dst, M, dsize, cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar());
cv.imshow('canvasOutput', dst);
src.delete(); dst.delete(); M.delete(); srcTri.delete(); dstTri.delete();
```
Point order matters: the official example uses TL, TR, BL, BR for both lists. Any order works **as long as both lists use the same one**. Our code sorts the corners as TL, TR, BR, BL.

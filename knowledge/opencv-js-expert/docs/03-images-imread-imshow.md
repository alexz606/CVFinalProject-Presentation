# Getting images in and out: imread, imshow, matFromImageData

> **Source (official):** OpenCV 4.13.0 documentation, page `tutorial_js_image_display`, reached from the OpenCV.js tutorials index https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
> **Read from (the file docs.opencv.org is generated from):** https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_gui/js_image_display/js_image_display.markdown
> **Also:** https://github.com/opencv/opencv/blob/4.13.0/modules/js/src/helpers.js (implementation of imread/imshow)
> **Retrieved:** 2026-12-11. Quotes are verbatim; anything marked *Note (ours)* is our addition, verified by running code.


- "OpenCV.js saves images as cv.Mat type. We use HTML canvas element to transfer cv.Mat to the web or in reverse."
- "Because canvas only support 8-bit RGBA image with continuous storage, the cv.Mat type is cv.CV_8UC4."
- **`cv.imread(imageSource)`**: "canvas element or id, or img element or id". Returns a `CV_8UC4` (RGBA) Mat.
- **`cv.imshow(canvasSource, mat)`**: "The function may scale the mat, depending on its depth": 8-bit unsigned is displayed as-is, 16-bit/32-bit integer values are divided by 256, and float values are multiplied by 255.
- Official example:
```js
let img = cv.imread(imageSource);
cv.imshow(canvasOutput, img);
img.delete();
```
- Manual route: `let imgData = ctx.getImageData(0, 0, canvas.width, canvas.height); let src = cv.matFromImageData(imgData);`

## Note (ours, read in `helpers.js`)
- `imread` also accepts an **`OffscreenCanvas`** (`img instanceof HTMLCanvasElement || img instanceof OffscreenCanvas`).
- `imshow` throws unless the target is an **`HTMLCanvasElement`**, so it works on the **main thread only**. In our worker, build `ImageData` from the Mat instead:
  `new ImageData(new Uint8ClampedArray(mat.data), mat.cols, mat.rows)` (needs a continuous CV_8UC4 Mat; copy, because `mat.data` is a view into the Wasm heap).

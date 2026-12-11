# cv.Mat, MatVector and delete()

> **Source (official):** OpenCV 4.13.0 documentation, page `tutorial_js_basic_ops`, reached from the OpenCV.js tutorials index https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
> **Read from (the file docs.opencv.org is generated from):** https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_core/js_basic_ops/js_basic_ops.markdown
> **Also:** `tutorial_js_usage` (https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_setup/js_usage/js_usage.markdown)
> **Retrieved:** 2026-12-11. Quotes are verbatim; anything marked *Note (ours)* is our addition, verified by running code.


## Properties
`src.cols`, `src.rows`, `src.size().width/height`, `src.depth()`, `src.channels()`, `src.type()`.
"src.type() is very important while debugging because a large number of errors in OpenCV.js code are caused by invalid data type."

## Constructors (verbatim)
```js
let mat = new cv.Mat();                                  // 1. default constructor
let mat = new cv.Mat(size, type);                        // 2. by size and type
let mat = new cv.Mat(rows, cols, type);                  // 3. by rows, cols, and type
let mat = new cv.Mat(rows, cols, type, new cv.Scalar()); // 4. with initialization value
let mat = cv.Mat.zeros(rows, cols, type);  // also cv.Mat.ones, cv.Mat.eye
let mat = cv.matFromArray(rows, cols, type, array);      // e.g. cv.matFromArray(2, 2, cv.CV_8UC1, [1, 2, 3, 4])
let mat = cv.matFromImageData(imgData);                  // from canvas ImageData
```
"@note Don't forget to delete cv.Mat when you don't want to use it any more."

## Copy and convert
`let dst = src.clone();` · `src.copyTo(dst, mask);` · `src.convertTo(dst, rtype, alpha = 1, beta = 0)`.

> **Note (ours):** on the 4.12 and 5.0 npm builds `clone()` is a **shallow** Emscripten handle copy unless the loader restores `clone = mat_clone`. See `01-loading-opencv-js.md`, "Mat.clone() is SHALLOW". Use our `cvReady`, or `copyTo`/`mat_clone()`.

## MatVector (verbatim)
```js
let mat = new cv.Mat();
let matVec = new cv.MatVector();
matVec.push_back(mat);
let cnt = matVec.get(0);
mat.delete(); matVec.delete(); cnt.delete();
```
"@note Don't forget to delete cv.Mat, cv.MatVector and cnt(the Mat you get from MatVector) when you don't want to use them any more."

## Pixel access
| Data property | C++ type | JS typed array | Mat type |
|---|---|---|---|
| `data` | uchar | Uint8Array | CV_8U |
| `data8S` | char | Int8Array | CV_8S |
| `data16U` | ushort | Uint16Array | CV_16U |
| `data16S` | short | Int16Array | CV_16S |
| `data32S` | int | Int32Array | CV_32S |
| `data32F` | float | Float32Array | CV_32F |
| `data64F` | double | Float64Array | CV_64F |

"Data manipulation is only valid for continuous Mat. You should use isContinuous() to check first." Also `ucharAt(row, col)` etc., and `ucharPtr(row, col)`.

## Why delete() (from "Using OpenCV.js")
"You have to call delete method of cv.Mat to free memory allocated in Emscripten's heap."

## Note (ours, measured)
Leaking 40 × 16 MB Mats grew the heap from 128 MiB to its 1 GiB cap, and it never shrank afterwards. Leaking more threw a bare number. Example 01 demonstrates the track-and-delete pattern and proves it.

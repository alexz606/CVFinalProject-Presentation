# Pipeline parameters (frozen for v1)

`public/js/pipeline.js` exposes `RestorePipeline` (worker) / `module.exports` (Node). Owner: opencv-js-expert. Consumers: webassembly-expert (worker), frontend-engineer (controls), technical-writer (How it works), qa-test-engineer.

## Stages (in order)
| Stage | Function | OpenCV calls |
|---|---|---|
| Prepare | `toRGB`, `limitSize(maxWorkSide)` | `cvtColor RGBA2RGB`, `resize INTER_AREA` |
| Detect damage | `detectDamage` | `GaussianBlur`, `morphologyEx BLACKHAT/TOPHAT`, `threshold`, `medianBlur`, `Sobel`, `magnitude`, `connectedComponentsWithStats`, `resize INTER_NEAREST` |
| Remove scratches | `removeScratches` | `dilate`, `inpaint INPAINT_TELEA` |
| Reduce noise | `denoise` | `bilateralFilter` |
| Sharpen | `sharpen` | `GaussianBlur`, `addWeighted` (unsharp mask) |
| Enlarge x2 | `superResolveFSRCNN` (learned, `cv.dnn`) or `enlargeLanczos` (fallback) | `readNetFromTensorflow`, `blobFromImage`, `Net.forward`, `cvtColor YCrCb`, `resize INTER_CUBIC/LANCZOS4` |

## User-facing parameters
| Name | Type / range | Default | UI control |
|---|---|---|---|
| `scratches` | boolean | `true` | "Remove scratches and dust" switch |
| `denoise` | `'off'\|'low'\|'medium'\|'high'` | `'medium'` | "Noise reduction" segmented control |
| `sharpen` | number 0 .. 1.5 | `0.6` | "Sharpness" slider |
| `enlarge` | `1\|2` | `2` | "Enlarge 2x" switch |

## Fixed (tuned) parameters
`maxWorkSide 1200`, `detectSide 800`, `detectKernel 15`, `detectBlur 0.8`, `detectThreshold 12`, `flatGradient 30`, `flatFraction 0.6`, `minScratchLength 25`, `maxScratchWidth 4`, `speckMinArea 4`, `speckMaxArea 150`, `damagedScratchesPerMP 3.5`, `inpaintRadius 3`, `sharpenSigma 1.2`. The detector values were chosen by a small grid search on `test_set/` itself (see `docs/build-log.md`), so the published scores are not from held-out data.

## Errors
`withParams` throws `RangeError` for `enlarge` not in {1,2} or an unknown `denoise` level.

## Honesty rule
"Super resolution" is only claimed when `enlargeMethod === 'fsrcnn-x2'` (the FSRCNN network ran). Otherwise the UI says "Enlarged 2x (Lanczos interpolation)".

# Pipeline parameters (v1.1)

`public/js/pipeline.js` exposes `RestorePipeline` (worker) / `module.exports` (Node). Owner: opencv-js-expert. Consumers: webassembly-expert (worker), frontend-engineer (controls), technical-writer (How it works), qa-test-engineer.

## Stages (in order)
| Stage | Function | OpenCV calls |
|---|---|---|
| Prepare | `toRGB`, `limitSize(maxWorkSide)` | `cvtColor RGBA2RGB`, `resize INTER_AREA` |
| Detect damage | `detectDamage` | `GaussianBlur`, `morphologyEx BLACKHAT/TOPHAT/OPEN`, `threshold`, `bitwise_and`, `medianBlur`, `Sobel`, `magnitude`, `connectedComponentsWithStats`, `resize INTER_NEAREST` |
| Remove scratches | `removeScratches` | `dilate`, `inpaint INPAINT_TELEA` |
| Reduce noise | `denoise` | `bilateralFilter` |
| Sharpen | `sharpen` | `GaussianBlur`, `addWeighted` (unsharp mask) |
| Enlarge x2 | `superResolveFSRCNN` (learned, `cv.dnn`) or `enlargeLanczos` (fallback) | `readNetFromTensorflow`, `blobFromImage`, `Net.forward`, `cvtColor YCrCb`, `resize INTER_CUBIC/LANCZOS4` |

## Calling convention
```js
restore(cv, rgba, params, opts)          // -> { rgba, width, height, damaged, scratchesPerMP, specksPerMP,
                                          //      enlargeMethod, srError, timings, params }
detectDamage(cv, rgb, params, opts)       // -> { mask, damaged, scratchesPerMP, specksPerMP, scratches, specks,
                                          //      giantFraction, splitComponents, droppedComponents }
withParams(params, tuned)                 // -> frozen, resolved params (JSON-serialisable)
```
- `params` comes from the page. **Only the four user keys below are read.** Every other key is ignored, so a page can never change `maxWorkSide`, kernels or thresholds.
- `opts.net` is the FSRCNN net (optional). `opts.now` is a clock. `opts.onProgress(stage, fraction)` reports progress.
- `opts.tuned` is for **Node tests and evaluation only**, never from the page. It may override any key in "Tuned parameters". An unknown key, a user key, or a non-finite or negative value throws `RangeError`. The worker must not pass it.
- Passing a resolved object (from `withParams`) as `params` reuses it unchanged.

## User-facing parameters (the only keys the page may set)
| Name | Type / range | Default | Validation | UI control |
|---|---|---|---|---|
| `scratches` | boolean | `true` | `false`, `'false'`, `0` → off; anything else → on | "Remove scratches and dust" switch |
| `denoise` | `'off'\|'low'\|'medium'\|'high'` | `'medium'` | other value → `RangeError` | "Noise reduction" segmented control |
| `sharpen` | number 0 .. 1.5 | `0.6` | clamped to 0 .. 1.5; non-numeric → 0 | "Sharpness" slider |
| `enlarge` | `1\|2` | `2` | `Number()` must be 1 or 2, else `RangeError` | "Enlarge 2x" switch |

## Tuned parameters (only through `opts.tuned`)
`maxWorkSide 1200`, `detectSide 800`, `detectKernel 15` (forced odd, ≥ 3), `detectBlur 0.8`, `detectThreshold 12`, `flatGradient 30`, `flatFraction 0.6`, `minScratchLength 25`, `maxScratchWidth 4`, `speckMinArea 4`, `speckMaxArea 150`, `maxComponentFraction 0.01`, `splitLevels 0`, `splitStep 1.5`, `splitLineFraction 0.5`, `damagedScratchesPerMP 3.5`, `repairLineLength 21`, `repairLineThreshold 20`, `repairMinLength 30`, `repairMaxWidth 3.5`, `inpaintRadius 3`, `sharpenSigma 1.2`. The detector values were chosen by a small grid search on `test_set/` itself (see `docs/build-log.md`), so the published scores are not from held-out data.

## Giant candidate components
A defect covers less than `maxComponentFraction` (1 %) of the detection image. On busy or grainy prints the threshold-12 candidates percolate into one component (58.5 % of *The Lost Cyclist*, 34 % of *Photo 7*). No shape test can judge such a component.
- With `splitLevels 0` (default), giant components are dropped. They are reported as `droppedComponents`, and `giantFraction` gives the share of the image they cover. This matches v1's decisions exactly.
- With `splitLevels n > 0`, the threshold is raised ×`splitStep` inside each giant component, up to n times (12 → 18 → 27 → 40 → 61 → 91), and the region is re-labelled. A piece split out this way counts as a scratch only if ≥ `splitLineFraction` of it survives the 12-direction line opening.
- Measured on `test_set/` (20 photos) with the current labels, where Photo 11 is damaged:

| Setting | TP | FP | FN | TN | Accuracy | Precision | Recall |
|---|---|---|---|---|---|---|---|
| `splitLevels 0` (default) | 6 | 5 | 1 | 8 | 0.70 | 0.545 | 0.857 |
| `splitLevels 5` | 7 | 10 | 0 | 3 | 0.50 | 0.412 | 1.000 |

- Split mode finds the one missed photo but adds 5 false positives (5 → 10). The Cyclist creases stay fused with foliage of equal contrast at every level, so its split "TP" comes from the print border and a torn corner, not the creases. That is why the default is 0.
- History, with the first labels (Photo 11 clean): `splitLevels 5` gave TP 6, FP 11, FN 0, TN 3 (accuracy 0.45). The default gave TP 5, FP 6, FN 1, TN 8 (accuracy 0.65). Relabelling Photo 11 moves one photo from FP to TP in both rows. The detector flags it either way.

## Enlarge, fallback and progress
- If `opts.net` is set and `enlarge` is 2, FSRCNN runs. If it throws (any tile), its Mats are freed. The stage then falls back to `enlargeLanczos`, returns `enlargeMethod: 'lanczos-x2'` and `srError: <message>`, and the job still succeeds. With no fallback, `srError` is `null`.
- `onProgress(stage, fraction)` keeps its signature. Calls are `detect 0.1`, `scratches 0.25`, `denoise 0.45`, `sharpen 0.6`, `enlarge 0.7`, then one `enlarge` call per FSRCNN tile row, rising to 0.98. Lanczos sends a single `enlarge 0.98`. Fractions never decrease.

## Errors
`withParams` throws `RangeError` for `enlarge` not in {1,2}, an unknown `denoise` level, or a bad `tuned` key/value. OpenCV errors are thrown as numbers. `errText(cv, e)` decodes them.

## Honesty rule
"Super resolution" is only claimed when `enlargeMethod === 'fsrcnn-x2'` (the FSRCNN network ran to completion). Otherwise the UI says "Enlarged 2x (Lanczos interpolation)".

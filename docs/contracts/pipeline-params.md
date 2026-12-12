# Pipeline parameters (v1.2)

`public/js/pipeline.js` exposes `RestorePipeline` (worker) / `module.exports` (Node). Owner: opencv-js-expert. Consumers: webassembly-expert (worker), frontend-engineer (controls), technical-writer (How it works), qa-test-engineer.

v1.2 (correction, no code change): the user-parameter table now states the worker's strict checks (`sanitizeParams` in `public/js/cv-worker.js`), which match `worker-protocol.md` v1.2. v1.1 wrongly listed the looser coercions of `withParams` as accepted input.

v1.2 (correction, after the worker was tightened): `sanitizeParams` now accepts `sharpen` only when `typeof v === 'number'` and the value is finite; `'0.8'`, `''`, `null` and `[1]` are no longer coerced, and the note about that looseness is removed. Same version; the pipeline itself is unchanged.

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
- `params` comes from the page, already checked by the worker (see "User-facing parameters"). **Only the four user keys below are read.** Every other key is ignored, so a page can never change `maxWorkSide`, kernels or thresholds.
- `opts.net` is the FSRCNN net (optional). `opts.now` is a clock. `opts.onProgress(stage, fraction)` reports progress.
- `opts.tuned` is for **Node tests and evaluation only**, never from the page. It may override any key in "Tuned parameters". An unknown key, a user key, or a non-finite or negative value throws `RangeError`. The worker must not pass it.
- Passing a resolved object (from `withParams`) as `params` reuses it unchanged.

## User-facing parameters (the only keys the page may set)
The **worker is the validation boundary**. `sanitizeParams` in `public/js/cv-worker.js` checks `msg.params` before any Mat exists. It keeps only the four keys below and drops every other key. A bad value makes the job fail with `{type:'error', phase:'job'}` (a `RangeError` message). A missing key (or `params` that is `null`/`undefined`) takes the default. `params` that is not an object is rejected.

| Name | Type / range | Default | Accepted by the worker (anything else → `RangeError`) | UI control |
|---|---|---|---|---|
| `scratches` | boolean | `true` | `true` or `false` only. `'false'`, `0`, `'yes'` and `null` are rejected. | "Remove scratches and dust" switch |
| `denoise` | `'off'\|'low'\|'medium'\|'high'` | `'medium'` | exactly one of the four strings | "Noise reduction" segmented control |
| `sharpen` | number 0 .. 1.5 | `0.6` | a value with `typeof v === 'number'` and `Number.isFinite(v)`, then clamped to 0 .. 1.5 (`9` → `1.5`, `-3` → `0`). No coercion: `'0.8'`, `''`, `null`, `[1]`, `true`, `NaN` and `Infinity` are rejected. | "Sharpness" slider |
| `enlarge` | `1\|2` | `2` | the numbers `1` or `2` only (strict `===`). `'2'`, `4` and `null` are rejected. | "Enlarge 2x" switch |

- Tested in `tests/unit/worker-helpers.test.mjs` (`sanitizeParams keeps the 4 user keys, clamps sharpen, drops everything else, rejects bad values` and `sanitizeParams: sharpen must be typeof number and finite (protocol v1.2), no coercion`).

## `pipeline.js` trusts its caller
`restore` and `withParams` do **not** repeat the worker's strict type checks. They assume the caller (the worker, or a Node test) already validated `params`, and they coerce leniently: `scratches` is off only for `false`, `'false'` or `0`; `sharpen` uses `Number(v) || 0`, then clamps; `enlarge` uses `Number(v)`. Only these still throw `RangeError` inside the pipeline: `enlarge` not 1 or 2 after `Number()`, an unknown `denoise` level, and a bad `opts.tuned` key or value. Do not call `restore` with unchecked page input from anywhere except through the worker.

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
The worker's `sanitizeParams` throws `RangeError` for any value outside the table above. Inside the pipeline, `withParams` throws `RangeError` only for `enlarge` not in {1,2}, an unknown `denoise` level, or a bad `tuned` key/value. OpenCV errors are thrown as numbers. `errText(cv, e)` decodes them.

## Honesty rule
"Super resolution" is only claimed when `enlargeMethod === 'fsrcnn-x2'` (the FSRCNN network ran to completion). Otherwise the UI says "Enlarged 2x (Lanczos interpolation)".

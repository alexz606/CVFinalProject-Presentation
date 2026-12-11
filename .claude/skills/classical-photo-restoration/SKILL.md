---
name: classical-photo-restoration
description: "Classical old-photo restoration with OpenCV.js: scratch masks via top-hat/black-hat, cv.inpaint, medianBlur, bilateralFilter, CLAHE, unsharp-mask sharpening and Cubic/Lanczos enlargement. Use when building or tuning the restore pipeline."
metadata:
  roster-id: B2
  owner: opencv-js-expert
  shared-by: [qa-test-engineer]
---
# Classical photo restoration pipeline (runs in the worker)

1. **Size guard**: downscale with `INTER_AREA` if the long side > ~2000 px.
2. **Scratch/dust mask**: gray → `morphologyEx(MORPH_TOPHAT)` (bright scratches) and `MORPH_BLACKHAT` (dark), rect kernel 9–15 px → `threshold` (or Otsu) → optionally keep long thin components (`findContours` + `minAreaRect` aspect > 5) → `dilate` 1–2 px.
3. **Inpaint**: `cv.inpaint(rgb, mask, out, 3, cv.INPAINT_TELEA)` (`INPAINT_NS` is the alternative).
4. **Denoise**: `medianBlur(3)` for specks, then `bilateralFilter(d 7–9, sigmaColor 50–75, sigmaSpace 50–75)`.
   `fastNlMeansDenoising` is **not** in opencv.js.
5. **Contrast (optional)**: `RGB2Lab` → split → `new cv.CLAHE(2–3, new cv.Size(8,8)).apply(L)` → merge → `Lab2RGB`.
6. **Sharpen**: unsharp mask `GaussianBlur(σ 1–2)` + `addWeighted(img, 1+a, blur, -a, 0)`, a = 0.5–1.0.
7. **Enlarge**: `cv.resize(…, fx, fy, cv.INTER_CUBIC | cv.INTER_LANCZOS4)` ×2/×4, capped at ≤ 4096 px long side, then a light sharpen.
8. Output RGBA → ImageData → PNG Blob.

Each step is a pure function `(Mat, params) → Mat` with its params saved in the scan record.
Default presets: `gentle`, `standard`, `heavy-damage`. Tune them on the QA photo set.

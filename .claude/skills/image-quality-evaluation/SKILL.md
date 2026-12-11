---
name: image-quality-evaluation
description: "Measure restoration quality objectively: a fixed photo test set, synthetic scratches/noise with ground truth, PSNR/SSIM, and before/after visual diffs. Use when tuning parameters or checking for regressions."
metadata:
  roster-id: B5
  owner: qa-test-engineer
  shared-by: [opencv-js-expert]
---
# Image-quality evaluation

- Test set in `tests/fixtures/photos/`: clean originals plus versions with **synthetic damage**
  (drawn scratches, salt-and-pepper, Gaussian noise, blur). That gives ground truth.
- Metrics (compute with opencv.js in Node):
  - PSNR: `10·log10(255² / MSE)`, with MSE from `cv.absdiff` → `convertTo(CV_32F)` → square → `cv.mean`.
  - SSIM: the standard Gaussian-window formula (GaussianBlur 11×11, σ 1.5) on gray.
- Gate: a restored output must beat the damaged input on PSNR and SSIM, per preset. Record baselines in `tests/quality-baseline.json`. Fail if a metric drops > 0.5 dB / 0.01.
- Real old photos have no ground truth: produce side-by-side PNGs for human review by Wren/Sable.

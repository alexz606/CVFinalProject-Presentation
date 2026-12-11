# Image quality: PSNR and SSIM

> **Source (official):** OpenCV 4.13.0 documentation, page `tutorial_video_input_psnr_ssim` (https://docs.opencv.org/4.13.0/d5/dc4/tutorial_video_input_psnr_ssim.html [verify page id])
> **Read from (the file the page is generated from):** https://github.com/opencv/opencv/blob/4.13.0/doc/tutorials/app/video_input_psnr_ssim.markdown
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- "The most common algorithm used for this is the PSNR (aka **Peak signal-to-noise ratio**). The simplest definition of this starts out from the *mean squared error*."
- MSE = 1/(c·i·j) Σ (I1 − I2)²; PSNR = 10 · log10(MAX_I² / MSE). "Here the MAX_I is the maximum valid value for a pixel. In case of the simple single byte image per pixel per channel this is 255. When two images are the same the MSE will give zero, resulting in an invalid divide by zero operation in the PSNR formula."
- "Typically result values are anywhere between 30 and 50 for video compression, where higher is better. If the images significantly differ you'll get much lower ones like 15 and so."
- "This similarity check is easy and fast to calculate, however in practice it may turn out somewhat inconsistent with human eye perception. The **structural similarity** algorithm aims to correct this." (SSIM: Wang, Bovik, Sheikh, Simoncelli, IEEE TIP 2004.)

## Our quality gate (*Note (ours)*, proven in `../examples/01-pipeline-unit-and-quality/`)
1. Start from a clean synthetic image (the ground truth).
2. Damage it in a known way (draw scratches, add noise) and keep the damage **mask**.
3. Restore, then assert `PSNR(restored, truth) > PSNR(damaged, truth) + margin`. Measure **inside the mask** too, because global PSNR hides local failures.
4. Lock today's numbers in as regression thresholds. A parameter change that lowers them fails CI.

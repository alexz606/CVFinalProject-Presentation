---
name: presentation-demo-script
description: "Build the final-project presentation and live demo script: problem, architecture (OpenCV.js + Wasm + Worker + IndexedDB on Netlify), CV pipeline with before/after results, metrics, limits and lessons. Use when preparing slides or a demo."
metadata:
  roster-id: I2
  owner: technical-writer
  shared-by: [orchestrator, opencv-js-expert, ui-designer-apple-liquid-glass]
---
# Presentation & demo script

Slide outline (10–12 slides): problem & goal → why in-browser (privacy, no server) → architecture diagram → OpenCV.js + WebAssembly + Worker → the pipeline step by step with images per stage → super-resolution: what's real vs interpolation → IndexedDB library (survives refresh) → results (PSNR/SSIM table, timings) → failure handling (cancel, memory, blocked upgrade) → deployment on Netlify → limits & future work.
Demo (≤ 4 min): open the production URL → upload a damaged photo → Restore → compare → save → **refresh** → the library is still there → camera capture with auto-crop → show DevTools IndexedDB.
Have a recorded fallback video. Visual style follows Sable's tokens.

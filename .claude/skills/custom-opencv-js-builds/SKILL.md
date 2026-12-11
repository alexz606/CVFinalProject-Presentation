---
name: custom-opencv-js-builds
description: "Build a custom opencv.js with Emscripten: trimmed function whitelist, --disable_single_file (separate .wasm), --simd, --threads, --build_loader. Use only when size or speed targets are missed with the prebuilt file."
metadata:
  roster-id: C5
  owner: webassembly-expert
  shared-by: [netlify-deploy-engineer]
---
# Custom opencv.js builds

- Build: `emcmake python ./opencv/platforms/js/build_js.py build_js` (Docker: `emscripten/emsdk`). With Emscripten ≥ 4.0.20 add `--cmake_option="-DCMAKE_CXX_STANDARD=17"`.
- Trim: edit `platforms/js/opencv_js.config.py` to keep only the functions we call (see the `opencv-js-api-mats` and restoration skills). Add `fastNlMeansDenoising` here if wanted.
- `--disable_single_file` → `opencv.js` + `opencv.wasm` (no base64 +33 %). Needs `application/wasm` on Netlify.
- `--simd` (WASM SIMD) and `--threads` (pthreads, needs COOP/COEP). `--build_loader` picks a variant by feature detection.
- Record the build command and Emscripten version in `public/vendor/BUILD.md`. Name the outputs with the version.
- Measure against the prebuilt baseline (time per stage, file size) before adopting.

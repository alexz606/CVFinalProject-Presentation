# Loading OpenCV.js and knowing when it is ready

> **Source (official):** OpenCV 4.13.0 documentation, page `tutorial_js_usage`, reached from the OpenCV.js tutorials index https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
> **Read from (the file docs.opencv.org is generated from):** https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_setup/js_usage/js_usage.markdown
> **Also:** https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_assets/utils.js (the loader the docs use), https://github.com/opencv/opencv/blob/4.13.0/modules/js/src/make_umd.py, https://github.com/opencv/opencv/blob/4.13.0/modules/js/CMakeLists.txt, and the "Build OpenCV.js" page `tutorial_js_setup` (https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_setup/js_setup/js_setup.markdown)
> **Retrieved:** 2026-12-11. Quotes are verbatim; anything marked *Note (ours)* is our addition, verified by running code.


## Where opencv.js comes from
- "You can get a copy of `opencv.js` from `opencv-{VERSION_NUMBER}-docs.zip` in each release, or simply download the prebuilt script from the online documentations at "https://docs.opencv.org/{VERSION_NUMBER}/opencv.js" (For example, https://docs.opencv.org/4.5.0/opencv.js. Use `4.x` if you want the latest build)."
- For this project: `https://docs.opencv.org/4.13.0/opencv.js`, self-hosted as `public/vendor/opencv-4.13.0.js`.

## Including it
```html
<!-- synchronous -->
<script src="opencv.js" type="text/javascript"></script>
<!-- asynchronous: "To be notified when opencv.js is ready, you can register a callback to onload attribute." -->
<script async src="opencv.js" onload="onOpenCvReady();" type="text/javascript"></script>
```

## Ready signal (official text)
- "Once `opencv.js` is ready, you can access OpenCV objects and functions through `cv` object. The promise-typed `cv` object should be unwrap with `await` operator."
- Official snippet: `cv = (cv instanceof Promise) ? await cv : cv;`
- Older pattern on the same page: define `var Module = { onRuntimeInitialized() { … } }` **before** the script tag.
- The docs' own loader (`utils.js`, `loadOpenCv`) handles three cases: `cv.getBuildInformation` already exists → ready; `cv instanceof Promise` → `cv = await cv`; otherwise set `cv['onRuntimeInitialized']`.

## Build facts that matter (from `CMakeLists.txt`, `build_js.py`, `make_umd.py`)
- `-s MODULARIZE=1 -s EXPORT_NAME="'cv'"`, so `cv` is a factory result (a Promise in current builds).
- `-s TOTAL_MEMORY=128MB -s WASM_MEM_MAX=1GB -s ALLOW_MEMORY_GROWTH=1`.
- Default `SINGLE_FILE=1` (Wasm base64-embedded in the .js), `USE_PTHREADS=0`, SIMD off.
- The UMD wrapper sets `root.cv` for browser globals **and** for workers (`typeof importScripts === 'function'`).

## Note (ours): never write a bare `await cv`, and fix `clone()`
On the 4.12 prebuilt build `cv` is a **thenable Module object**, not a Promise. `await cv` then loops forever and freezes the thread (we tested it: even an 8 s timer never fired). Wait for readiness like this (tested on the 4.12 and 5.0 builds; see `examples/01-load-and-mat-lifecycle`):
```js
function cvReady(cv) {
  return new Promise((resolve, reject) => {
    const done = (m) => {
      if (typeof m.then === 'function') delete m.then;              // 4.12: thenable → avoid the await hang
      if (typeof m.Mat?.prototype.mat_clone === 'function') {       // Emscripten ≥3.1.71: clone() is shallow
        m.Mat.prototype.clone = m.Mat.prototype.mat_clone;          // restore OpenCV's deep copy
      }
      resolve(m);
    };
    if (cv instanceof Promise) return cv.then(done, reject);
    if (typeof cv.Mat === 'function') return done(cv);
    const previous = cv.onRuntimeInitialized;                       // chain, never overwrite (4.13 puts its own fix here)
    cv.onRuntimeInitialized = () => { previous?.(); done(cv); };
  });
}
```

## Note (ours): `Mat.clone()` is SHALLOW on current builds (verified)
- On the 4.12 npm build **and** the 5.0 npm build, `cv.Mat.prototype.clone` is Emscripten's `ClassHandle.clone()`. It returns a second JS handle to the **same** C++ Mat, so writing to the "clone" changes the original (same `data.byteOffset`). We found this when a QA fixture's "damaged copy" turned out to be the truth image itself.
- OpenCV's own source explains it (4.13.0 `modules/js/src/helpers.js`): "Override Emscripten's shallow clone() with OpenCV's deep copy mat_clone() … Background: Emscripten 3.1.71+ added ClassHandle.clone() which only does shallow copy. See: https://github.com/opencv/opencv/pull/26643 See: https://github.com/opencv/opencv/issues/27572". 4.12.0's helpers.js has no such fix; 4.13.0 applies it in `Module.onRuntimeInitialized`. So a loader that *assigns* `cv.onRuntimeInitialized` would silently drop the fix. Our `cvReady` above **chains** the hook and also applies `clone = mat_clone` itself.
- Without the fix, `deleting` the shallow clone is a no-op (the original is still alive), but every write leaks into the source. Safe alternatives: `src.copyTo(dst)` or `src.mat_clone()`, both deep on every build we tested.
- Proven in `../examples/01-load-and-mat-lifecycle/with-mats.test.mjs` ("clone() is a deep copy after cvReady").

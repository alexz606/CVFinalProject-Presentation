// Load opencv.js in Node for the runnable examples.
// Uses $OPENCV_JS if set (e.g. public/vendor/opencv-4.13.0.js), else knowledge/.cache/opencv.js
// (fetch it with: bash knowledge/_tools/get-opencv.sh).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const OPENCV_PATH = process.env.OPENCV_JS ?? path.join(here, '..', '.cache', 'opencv.js');

// Hang-safe readiness (see knowledge/opencv-js-expert/docs/01-loading-opencv-js.md).
export function cvReady(cv) {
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

let cached;
export function loadCv() {
  if (!fs.existsSync(OPENCV_PATH)) throw new Error(`opencv.js not found at ${OPENCV_PATH}. Run: bash knowledge/_tools/get-opencv.sh`);
  const scope = path.join(path.dirname(OPENCV_PATH), 'package.json');
  if (!process.env.OPENCV_JS && !fs.existsSync(scope)) throw new Error(`${scope} missing: opencv.js would load as an ES module. Run: bash knowledge/_tools/get-opencv.sh`);
  cached ??= cvReady(createRequire(import.meta.url)(OPENCV_PATH));
  return cached;
}

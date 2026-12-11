// Load the SHIPPED opencv.js (public/vendor) in Node with the hang-safe cvReady, and the shipped pipeline.
// cvReady comes from knowledge/_tools/opencv.mjs (deletes the thenable .then, restores deep clone).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const OPENCV_FILE = path.join(ROOT, 'public/vendor/opencv-4.12.0.js');
export const MODEL_FILE = path.join(ROOT, 'public/models/fsrcnn-x2-1.0.0.pb');
export const pipeline = require(path.join(ROOT, 'public/js/pipeline.js'));

export function cvReady(cv) {
  return new Promise((resolve, reject) => {
    const done = (m) => {
      if (typeof m.then === 'function') delete m.then;
      if (typeof m.Mat?.prototype.mat_clone === 'function') m.Mat.prototype.clone = m.Mat.prototype.mat_clone;
      resolve(m);
    };
    if (cv instanceof Promise) return cv.then(done, reject);
    if (typeof cv.Mat === 'function') return done(cv);
    const previous = cv.onRuntimeInitialized;
    cv.onRuntimeInitialized = () => { previous?.(); done(cv); };
  });
}

let cached;
export const loadCv = () => (cached ??= cvReady(require(OPENCV_FILE)));

let net;
export async function loadNet() {
  const cv = await loadCv();
  net ??= pipeline.loadFSRCNN(cv, fs.readFileSync(MODEL_FILE));
  return net;
}

/** Decode any image file (jpg/png/webp, spaces in names) to a CV_8UC4 Mat with sharp. Caller deletes it. */
export async function readRGBA(file, { maxSide } = {}) {
  const sharp = require('sharp');
  let img = sharp(file).rotate();
  if (maxSide) img = img.resize(maxSide, maxSide, { fit: 'inside', withoutEnlargement: true });
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const cv = await loadCv();
  const m = new cv.Mat(info.height, info.width, cv.CV_8UC4);
  m.data.set(data);
  return m;
}

/** Encode an RGBA or RGB Mat to JPEG/PNG with sharp. */
export async function writeImage(mat, file, { width } = {}) {
  const sharp = require('sharp');
  let img = sharp(Buffer.from(mat.data), { raw: { width: mat.cols, height: mat.rows, channels: mat.channels() } });
  if (width) img = img.resize(width);
  await (file.endsWith('.png') ? img.png() : img.jpeg({ quality: 85 })).toFile(file);
}

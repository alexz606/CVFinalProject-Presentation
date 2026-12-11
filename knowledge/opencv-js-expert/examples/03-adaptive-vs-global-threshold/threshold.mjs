import { withMats } from '../01-load-and-mat-lifecycle/with-mats.mjs';

// gray: CV_8UC1 Mat. Returns a copied Uint8Array mask (255 = mark).
export const adaptiveMask = (cv, gray, blockSize = 31, C = 10) => withMats(cv, (track) => {
  const dst = track(new cv.Mat());
  cv.adaptiveThreshold(gray, dst, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY_INV, blockSize, C);
  return new Uint8Array(dst.data);
});
export const otsuMask = (cv, gray) => withMats(cv, (track) => {
  const dst = track(new cv.Mat());
  cv.threshold(gray, dst, 0, 255, cv.THRESH_BINARY_INV | cv.THRESH_OTSU);
  return new Uint8Array(dst.data);
});

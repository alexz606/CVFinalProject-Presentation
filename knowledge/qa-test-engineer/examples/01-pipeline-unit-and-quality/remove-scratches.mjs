// Unit under test: light-scratch removal = top-hat detection → threshold → dilate → inpaint (Telea).
export function removeScratches(cv, gray, w, h, { kernel = 9, thresh = 40 } = {}) {
  const mats = []; const t = (m) => (mats.push(m), m);
  try {
    const src = t(cv.matFromArray(h, w, cv.CV_8UC1, Array.from(gray)));
    const k = t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(kernel, kernel)));
    const tophat = t(new cv.Mat()); cv.morphologyEx(src, tophat, cv.MORPH_TOPHAT, k);
    const mask = t(new cv.Mat()); cv.threshold(tophat, mask, thresh, 255, cv.THRESH_BINARY);
    const k3 = t(cv.Mat.ones(3, 3, cv.CV_8U)); cv.dilate(mask, mask, k3);
    const out = t(new cv.Mat()); cv.inpaint(src, mask, out, 3, cv.INPAINT_TELEA);
    return { pixels: Uint8Array.from(out.data), maskPixels: Uint8Array.from(mask.data) };
  } finally { mats.forEach((m) => m.delete()); }
}

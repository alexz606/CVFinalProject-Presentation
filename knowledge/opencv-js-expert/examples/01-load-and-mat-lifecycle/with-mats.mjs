// The allocation pattern every OpenCV.js function in this project follows.
export let liveMats = 0; // debug counter: allocations not yet deleted

export function withMats(cv, fn) {
  const mats = [];
  const track = (m) => { mats.push(m); liveMats++; return m; };
  try {
    return fn(track);
  } finally {
    for (const m of mats) { try { m.delete(); liveMats--; } catch { /* already deleted */ } }
  }
}

export function cvErrorMessage(cv, e) {
  return typeof e === 'number' ? cv.exceptionFromPtr(e).msg : String(e?.message ?? e);
}

// RGBA ImageData-like {data, width, height} -> gray, blurred, edge map as RGBA bytes (copied out of the heap).
export function edgesRGBA(cv, img) {
  return withMats(cv, (track) => {
    const src = track(cv.matFromImageData(img));
    const gray = track(new cv.Mat());
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    const blur = track(new cv.Mat());
    cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0);
    const edges = track(new cv.Mat());
    cv.Canny(blur, edges, 50, 150);
    const out = track(new cv.Mat());
    cv.cvtColor(edges, out, cv.COLOR_GRAY2RGBA);
    return { data: new Uint8ClampedArray(out.data), width: out.cols, height: out.rows };
  });
}

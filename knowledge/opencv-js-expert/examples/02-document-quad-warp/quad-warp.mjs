import { withMats } from '../01-load-and-mat-lifecycle/with-mats.mjs';

const orderCorners = (pts) => {           // -> [TL, TR, BR, BL]
  const sum = pts.map((p) => p.x + p.y), diff = pts.map((p) => p.y - p.x);
  return [pts[sum.indexOf(Math.min(...sum))], pts[diff.indexOf(Math.min(...diff))],
          pts[sum.indexOf(Math.max(...sum))], pts[diff.indexOf(Math.max(...diff))]];
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// src: RGBA cv.Mat (not deleted here). Returns { corners, mat } or null. Caller deletes result.mat.
export function findAndFlatten(cv, src, { minAreaRatio = 0.2 } = {}) {
  return withMats(cv, (track) => {
    const gray = track(new cv.Mat()); cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
    const edges = track(new cv.Mat()); cv.Canny(gray, edges, 50, 150);
    const k = track(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3)));
    cv.dilate(edges, edges, k);                       // close small gaps in the outline
    const contours = track(new cv.MatVector()); const hierarchy = track(new cv.Mat());
    cv.findContours(edges, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

    let best = null, bestArea = 0;
    for (let i = 0; i < contours.size(); i++) {
      const cnt = track(contours.get(i));
      const area = cv.contourArea(cnt);
      if (area > bestArea) { bestArea = area; best = cnt; }
    }
    if (!best || bestArea < minAreaRatio * src.rows * src.cols) return null;
    const approx = track(new cv.Mat());
    cv.approxPolyDP(best, approx, 0.02 * cv.arcLength(best, true), true);
    if (approx.rows !== 4) return null;

    const pts = []; for (let i = 0; i < 4; i++) pts.push({ x: approx.data32S[2 * i], y: approx.data32S[2 * i + 1] });
    const [tl, tr, br, bl] = orderCorners(pts);
    const w = Math.round(Math.max(dist(tl, tr), dist(bl, br)));
    const h = Math.round(Math.max(dist(tl, bl), dist(tr, br)));
    const srcPts = track(cv.matFromArray(4, 1, cv.CV_32FC2, [tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y]));
    const dstPts = track(cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, w - 1, 0, w - 1, h - 1, 0, h - 1]));
    const M = track(cv.getPerspectiveTransform(srcPts, dstPts));
    const out = new cv.Mat();                         // returned: NOT tracked
    cv.warpPerspective(src, out, M, new cv.Size(w, h), cv.INTER_LINEAR, cv.BORDER_REPLICATE, new cv.Scalar());
    return { corners: [tl, tr, br, bl], mat: out };
  });
}

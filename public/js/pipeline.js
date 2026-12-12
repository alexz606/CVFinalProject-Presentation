/* Old Photo Restorer: the restoration pipeline (owner: opencv-js-expert).
 *
 * Classic script with a CommonJS fallback, so the SAME file runs:
 *   - in the Web Worker:  importScripts('/js/pipeline.js')  ->  self.RestorePipeline
 *   - in Node tests:      require('public/js/pipeline.js')
 * Every function is pure: it takes `cv` plus input Mats and returns NEW Mats. The caller owns and
 * deletes the returned Mats. Every temporary Mat is deleted in `finally` (see tests/unit/pipeline.test.mjs,
 * which checks for leaks). Parameters and their ranges: docs/contracts/pipeline-params.md.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RestorePipeline = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULTS = Object.freeze({
    maxWorkSide: 1200,        // longest side the pipeline works at (bigger inputs are shrunk with INTER_AREA)
    scratches: true,          // detect + inpaint scratches and specks
    detectSide: 800,          // damage detection runs at this longest side (thresholds are in these pixels)
    detectKernel: 15,         // odd structuring-element size for top-hat / black-hat
    detectBlur: 0.8,          // Gaussian sigma before top-hat / black-hat (suppresses JPEG and grain noise)
    detectThreshold: 12,      // grey levels a defect must stand out from its surroundings
    flatGradient: 30,         // background counts as flat where the smoothed gradient is below this
    flatFraction: 0.6,        // share of a component that must lie on flat background
    minScratchLength: 25,     // a scratch is at least this long (px at detectSide) ...
    maxScratchWidth: 4,       // ... and at most this wide on average (area / length)
    speckMinArea: 4,          // a speck is a compact blob of 4 .. 150 px
    speckMaxArea: 150,
    maxComponentFraction: 0.01, // a defect covers < 1 % of the image; bigger candidate components are "giant"
    splitLevels: 0,           // giant components: how many times to raise the threshold inside them and re-label
                              // (0 = drop giants, as v1 did implicitly; see the contract for the measured trade-off)
    splitStep: 1.5,           // ... factor per level (12 -> 18 -> 27 -> 40 -> 61 -> 91 grey levels)
    splitLineFraction: 0.5,   // ... a piece split out of a giant counts only if this share of it is line-shaped
    damagedScratchesPerMP: 3.5, // decision: "damaged" if scratches per megapixel (at detectSide) >= this
    repairLineLength: 21,     // repair mask: morphological opening with 12 rotated line elements this long
    repairLineThreshold: 20,  // ... and this much line response (grey levels)
    repairMinLength: 30,      // a repaired line is at least this long ...
    repairMaxWidth: 3.5,      // ... and at most this wide on average (keeps real edges and borders out)
    inpaintRadius: 3,
    denoise: 'medium',        // 'off' | 'low' | 'medium' | 'high'
    sharpen: 0.6,             // unsharp-mask amount, 0 .. 1.5
    sharpenSigma: 1.2,
    enlarge: 2,               // 1 (off) or 2
  });

  const DENOISE = { off: null, low: { d: 5, sc: 20, ss: 5 }, medium: { d: 7, sc: 35, ss: 7 }, high: { d: 9, sc: 60, ss: 9 } };

  /** The only keys a page (the worker's `params`) may set. Everything else in DEFAULTS is tuned. */
  const USER_KEYS = Object.freeze(['scratches', 'denoise', 'sharpen', 'enlarge']);
  const RESOLVED = Symbol('resolvedParams');

  /**
   * Resolve parameters.
   * - `user` (from the page) may only set USER_KEYS. They are validated and clamped; every other key is
   *   IGNORED, so a page can never override the tuned internals.
   * - `tuned` (Node tests and evaluation only; `restore`/`detectDamage` take it as `opts.tuned`) may
   *   override any non-user key of DEFAULTS. Unknown keys or non-finite / negative values throw RangeError.
   * Returns a frozen object. Passing a resolved object back in returns it unchanged (stages reuse it).
   */
  function withParams(user, tuned) {
    const u = user || {};
    if (u[RESOLVED]) return u;
    const q = Object.assign({}, DEFAULTS);
    if (tuned) {
      for (const k of Object.keys(tuned)) {
        if (!(k in DEFAULTS) || USER_KEYS.includes(k)) throw new RangeError(`unknown tuned param '${k}'`);
        const v = Number(tuned[k]);
        if (!Number.isFinite(v) || v < 0) throw new RangeError(`tuned param '${k}' must be a finite number >= 0`);
        q[k] = v;
      }
    }
    if (u.scratches !== undefined) q.scratches = u.scratches !== false && u.scratches !== 'false' && u.scratches !== 0;
    if (u.denoise !== undefined) {
      if (!Object.prototype.hasOwnProperty.call(DENOISE, u.denoise)) throw new RangeError('denoise must be off|low|medium|high');
      q.denoise = u.denoise;
    }
    if (u.sharpen !== undefined) q.sharpen = Math.min(1.5, Math.max(0, Number(u.sharpen) || 0));
    if (u.enlarge !== undefined) {
      const e = Number(u.enlarge);
      if (e !== 1 && e !== 2) throw new RangeError('enlarge must be 1 or 2');
      q.enlarge = e;
    }
    q.detectKernel = Math.max(3, Math.round(q.detectKernel));
    if (q.detectKernel % 2 === 0) q.detectKernel += 1;
    q.splitLevels = Math.round(q.splitLevels);
    Object.defineProperty(q, RESOLVED, { value: true });   // non-enumerable: not in JSON, cannot come via postMessage
    return Object.freeze(q);
  }

  /** Readable text for an OpenCV.js error (thrown as a number) or a JS error. */
  function errText(cv, e) {
    if (typeof e === 'number' && cv && typeof cv.exceptionFromPtr === 'function') {
      try { return cv.exceptionFromPtr(e).msg; } catch (_) { /* fall through */ }
    }
    return String((e && e.message) || e);
  }

  /** RGBA (CV_8UC4) -> RGB (CV_8UC3). inpaint and bilateralFilter reject 4 channels. */
  function toRGB(cv, rgba) {
    const rgb = new cv.Mat();
    if (rgba.channels() === 4) cv.cvtColor(rgba, rgb, cv.COLOR_RGBA2RGB);
    else if (rgba.channels() === 1) cv.cvtColor(rgba, rgb, cv.COLOR_GRAY2RGB);
    else rgba.copyTo(rgb);
    return rgb;
  }

  /** Deep copy (Mat.clone() is shallow on some opencv.js builds, so never rely on it). */
  function copy(cv, src) { const out = new cv.Mat(); src.copyTo(out); return out; }

  /** RGB -> RGBA with opaque alpha. */
  function toRGBA(cv, rgb) {
    const out = new cv.Mat();
    cv.cvtColor(rgb, out, cv.COLOR_RGB2RGBA);
    return out;
  }

  /** Shrink so the longest side is <= maxSide (INTER_AREA). Always returns a new Mat. */
  function limitSize(cv, src, maxSide) {
    const long = Math.max(src.cols, src.rows);
    const out = new cv.Mat();
    if (long <= maxSide) { src.copyTo(out); return out; }
    const s = maxSide / long;
    cv.resize(src, out, new cv.Size(Math.round(src.cols * s), Math.round(src.rows * s)), 0, 0, cv.INTER_AREA);
    return out;
  }

  /** Thin rotated line element (len x len, CV_8UC1) at angle t (radians). Caller deletes it. */
  function lineKernel(cv, len, t) {
    const se = cv.Mat.zeros(len, len, cv.CV_8UC1), c = (len - 1) / 2;
    cv.line(se, new cv.Point(Math.round(c - c * Math.cos(t)), Math.round(c - c * Math.sin(t))),
      new cv.Point(Math.round(c + c * Math.cos(t)), Math.round(c + c * Math.sin(t))), new cv.Scalar(1), 1);
    return se;
  }

  /**
   * Pixel-level line evidence: a thin-structure response (7x7 top/black-hat of `soft`) opened with 12 rotated
   * line elements, so only pixels lying on a straight run >= repairLineLength survive. Returns CV_8UC1 0/255.
   */
  function lineMapOf(cv, soft, p) {
    const best = cv.Mat.zeros(soft.rows, soft.cols, cv.CV_8UC1), opened = new cv.Mat(), out = new cv.Mat();
    const k7 = cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(7, 7)), bh = new cv.Mat(), th = new cv.Mat(), resp = new cv.Mat();
    try {
      cv.morphologyEx(soft, bh, cv.MORPH_BLACKHAT, k7);       // a small element: only thin structures respond
      cv.morphologyEx(soft, th, cv.MORPH_TOPHAT, k7);
      cv.max(bh, th, resp);
      for (let a = 0; a < 12; a++) {
        const se = lineKernel(cv, p.repairLineLength, (Math.PI * a) / 12);
        try { cv.morphologyEx(resp, opened, cv.MORPH_OPEN, se); cv.max(best, opened, best); } finally { se.delete(); }
      }
      cv.threshold(best, out, p.repairLineThreshold, 255, cv.THRESH_BINARY);
      return out;
    } catch (e) { out.delete(); throw e; } finally { for (const x of [best, opened, k7, bh, th, resp]) x.delete(); }
  }

  /** OR the long, very thin components of `lineMap` into `mask` (in place). */
  function addRepairLines(cv, lineMap, mask, p) {
    const labels = new cv.Mat(), stats = new cv.Mat(), cents = new cv.Mat();
    try {
      const n = cv.connectedComponentsWithStats(lineMap, labels, stats, cents, 8, cv.CV_32S);
      const keep = new Uint8Array(n);
      for (let i = 1; i < n; i++) {
        const area = stats.intAt(i, cv.CC_STAT_AREA);
        const len = Math.max(stats.intAt(i, cv.CC_STAT_WIDTH), stats.intAt(i, cv.CC_STAT_HEIGHT));
        if (len >= p.repairMinLength && area / len <= p.repairMaxWidth) keep[i] = 1;
      }
      const L = labels.data32S, M = mask.data;                 // views taken after the last allocation
      for (let i = 0; i < L.length; i++) if (keep[L[i]]) M[i] = 255;
    } finally { for (const x of [labels, stats, cents]) x.delete(); }
  }

  /**
   * Find thin scratches, creases and dust specks (classical, no learning).
   * 1. Shrink to `detectSide` so the thresholds mean the same thing on every input size.
   * 2. Black-hat (small DARK defects) and top-hat (small BRIGHT defects) of a lightly blurred copy,
   *    thresholded at `detectThreshold` grey levels.
   * 3. Giant components: a defect covers less than `maxComponentFraction` of the image. On a busy or grainy
   *    print the candidates percolate into one region (58 % of The Lost Cyclist), which no shape test can
   *    judge. Such a component is split `splitLevels` times by raising the threshold by `splitStep` inside
   *    it only and re-labelling (a walk down the component tree); a piece split out of it must also be
   *    line-shaped (>= `splitLineFraction` on the line map), since thin texture fragments are not.
   *    Whatever is still giant after the last level is scene, not damage, and is dropped (counted).
   * 4. Keep a component only if >= `flatFraction` of it lies on FLAT background (gradient of a
   *    median+Gaussian smoothed copy < `flatGradient`), because real detail also lights up top-hat filters.
   * 5. A kept component is a SCRATCH if it is long and thin (length >= minScratchLength,
   *    area/length <= maxScratchWidth) and a SPECK if it is compact and small.
   * Decision: damaged if scratches per megapixel >= damagedScratchesPerMP.
   * 6. The REPAIR mask is wider than the decision: the kept components plus every long, very thin line of
   *    the line map (scratches also cross detail).
   * @param {object} [params] user params (USER_KEYS) or an already-resolved params object
   * @param {{tuned?: object}} [opts] tuned overrides (tests / evaluation only)
   * @returns {{ mask: cv.Mat, scratchesPerMP: number, specksPerMP: number, damaged: boolean, scratches: number,
   *   specks: number, giantFraction: number, splitComponents: number, droppedComponents: number }}
   *   mask is CV_8UC1 at the size of `rgb` (255 = defect to inpaint); the caller deletes it.
   *   giantFraction = share of the detection image covered by giant components at the base threshold.
   */
  function detectDamage(cv, rgb, params, opts) {
    const p = withParams(params, opts && opts.tuned);
    const mats = [];
    const track = (m) => { mats.push(m); return m; };
    let mask = null;
    try {
      const small = track(limitSize(cv, rgb, p.detectSide));
      const R = small.rows, C = small.cols, N = R * C;
      const gray = track(new cv.Mat()), soft = track(new cv.Mat()), black = track(new cv.Mat()), top = track(new cv.Mat());
      const resp = track(new cv.Mat()), cand = track(new cv.Mat());
      const bg = track(new cv.Mat()), gx = track(new cv.Mat()), gy = track(new cv.Mat()), mag = track(new cv.Mat()), flat = track(new cv.Mat());
      const labels = track(new cv.Mat()), stats = track(new cv.Mat()), cents = track(new cv.Mat());
      const keepMask = track(new cv.Mat(R, C, cv.CV_8UC1, new cv.Scalar(0)));
      const giant = track(new cv.Mat(R, C, cv.CV_8UC1, new cv.Scalar(0)));
      const kernel = track(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(p.detectKernel, p.detectKernel)));

      cv.cvtColor(small, gray, cv.COLOR_RGB2GRAY);
      cv.GaussianBlur(gray, soft, new cv.Size(0, 0), p.detectBlur, p.detectBlur, cv.BORDER_DEFAULT);
      cv.morphologyEx(soft, black, cv.MORPH_BLACKHAT, kernel);
      cv.morphologyEx(soft, top, cv.MORPH_TOPHAT, kernel);
      cv.max(black, top, resp);

      cv.medianBlur(gray, bg, p.detectKernel);
      cv.GaussianBlur(bg, bg, new cv.Size(0, 0), 3, 3, cv.BORDER_DEFAULT);
      cv.Sobel(bg, gx, cv.CV_32F, 1, 0);
      cv.Sobel(bg, gy, cv.CV_32F, 0, 1);
      cv.magnitude(gx, gy, mag);
      cv.threshold(mag, flat, p.flatGradient, 255, cv.THRESH_BINARY_INV);
      flat.convertTo(flat, cv.CV_8U);
      const lineMap = track(lineMapOf(cv, soft, p));

      const cap = Math.max(p.speckMaxArea, p.maxComponentFraction * N);
      let t = p.detectThreshold, scratches = 0, specks = 0, giantPixels0 = 0, splitComponents = 0, droppedComponents = 0;
      cv.threshold(resp, cand, t, 255, cv.THRESH_BINARY);
      for (let level = 0; ; level++) {
        const n = cv.connectedComponentsWithStats(cand, labels, stats, cents, 8, cv.CV_32S);
        // Heap views are taken AFTER the last allocation of this level (heap growth detaches older views),
        // and no cv call runs while they are in use.
        const L = labels.data32S, S = stats.data32S, F = flat.data, LM = lineMap.data, K = keepMask.data, G = giant.data;
        const onFlat = new Float64Array(n), onLine = new Float64Array(n);
        for (let i = 0; i < N; i++) if (L[i]) { if (F[i]) onFlat[L[i]]++; if (LM[i]) onLine[L[i]]++; }
        const cls = new Uint8Array(n);            // 0 drop, 1 keep (scratch or speck), 2 giant -> split further
        let giants = 0;
        for (let i = 1; i < n; i++) {
          const area = S[i * 5 + cv.CC_STAT_AREA];
          const len = Math.max(S[i * 5 + cv.CC_STAT_WIDTH], S[i * 5 + cv.CC_STAT_HEIGHT]);
          if (area > cap) {
            if (level === 0) giantPixels0 += area;
            if (level < p.splitLevels) { cls[i] = 2; giants++; } else droppedComponents++;
            continue;
          }
          if (onFlat[i] / area < p.flatFraction) continue;
          const lineShaped = level === 0 || onLine[i] / area >= p.splitLineFraction;
          if (lineShaped && len >= p.minScratchLength && area / len <= p.maxScratchWidth) { cls[i] = 1; scratches++; }
          else if (level === 0 && area >= p.speckMinArea && area <= p.speckMaxArea && len <= 2 * Math.sqrt(area) + 2) { cls[i] = 1; specks++; }
        }
        for (let i = 0; i < N; i++) {
          const c = cls[L[i]];
          if (c === 1) K[i] = 255;
          G[i] = c === 2 ? 255 : 0;
        }
        if (!giants) break;
        splitComponents += giants;
        t *= p.splitStep;
        cv.threshold(resp, cand, t, 255, cv.THRESH_BINARY);
        cv.bitwise_and(cand, giant, cand);        // re-label only inside the giant components
      }

      addRepairLines(cv, lineMap, keepMask, p);
      mask = new cv.Mat();
      if (C === rgb.cols && R === rgb.rows) keepMask.copyTo(mask);
      else cv.resize(keepMask, mask, new cv.Size(rgb.cols, rgb.rows), 0, 0, cv.INTER_NEAREST);
      const mp = N / 1e6;
      const scratchesPerMP = scratches / mp, specksPerMP = specks / mp;
      return { mask, scratchesPerMP, specksPerMP, damaged: scratchesPerMP >= p.damagedScratchesPerMP,
        scratches, specks, giantFraction: giantPixels0 / N, splitComponents, droppedComponents };
    } catch (e) {
      if (mask) mask.delete();
      throw e;
    } finally {
      for (const x of mats) x.delete();
    }
  }

  /** Inpaint the masked pixels (Telea). The mask is grown by 1 px so defect edges are covered. */
  function removeScratches(cv, rgb, mask, radius) {
    const grown = new cv.Mat(), kernel = cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(3, 3));
    const out = new cv.Mat();
    try {
      cv.dilate(mask, grown, kernel);
      cv.inpaint(rgb, grown, out, radius || DEFAULTS.inpaintRadius, cv.INPAINT_TELEA);
      return out;
    } catch (e) { out.delete(); throw e; } finally { grown.delete(); kernel.delete(); }
  }

  /** Edge-preserving noise reduction (bilateral filter). 'off' returns a copy. */
  function denoise(cv, rgb, level) {
    const cfg = DENOISE[level || 'medium'];
    const out = new cv.Mat();
    try {
      if (!cfg) rgb.copyTo(out);
      else cv.bilateralFilter(rgb, out, cfg.d, cfg.sc, cfg.ss, cv.BORDER_DEFAULT);
      return out;
    } catch (e) { out.delete(); throw e; }
  }

  /** Unsharp mask: out = src*(1+amount) - blur*amount. */
  function sharpen(cv, rgb, amount, sigma) {
    const blur = new cv.Mat(), out = new cv.Mat();
    try {
      if (!amount) { rgb.copyTo(out); return out; }
      cv.GaussianBlur(rgb, blur, new cv.Size(0, 0), sigma || DEFAULTS.sharpenSigma, sigma || DEFAULTS.sharpenSigma, cv.BORDER_DEFAULT);
      cv.addWeighted(rgb, 1 + amount, blur, -amount, 0, out);
      return out;
    } catch (e) { out.delete(); throw e; } finally { blur.delete(); }
  }

  /** Classical enlargement (Lanczos-4). Used when no SR network is available or FSRCNN failed. */
  function enlargeLanczos(cv, rgb, scale) {
    const out = new cv.Mat();
    try {
      if (scale === 1) { rgb.copyTo(out); return out; }
      cv.resize(rgb, out, new cv.Size(rgb.cols * scale, rgb.rows * scale), 0, 0, cv.INTER_LANCZOS4);
      return out;
    } catch (e) { out.delete(); throw e; }
  }

  /**
   * Learned x2 super resolution with FSRCNN (cv.dnn). Like OpenCV's dnn_superres: the network
   * enlarges the luma (Y of YCrCb, float 0..1); chroma is enlarged bicubically. Runs in tiles so the
   * 56-channel activations stay small on the Wasm heap.
   * @param {number} [tile] tile side in px (default 160)
   * @param {(f: number) => void} [onRow] called after each tile row with the share done (0 < f <= 1)
   */
  function superResolveFSRCNN(cv, net, rgb, tile, onRow) {
    const T = tile || 160, PAD = 8, S = 2;
    const mats = [];
    const track = (m) => { mats.push(m); return m; };
    let out = null;
    try {
      const ycc = track(new cv.Mat()), chans = track(new cv.MatVector()), yF = track(new cv.Mat());
      const big = track(new cv.Mat()), bigChans = track(new cv.MatVector()), y8 = track(new cv.Mat()), merged = track(new cv.Mat());
      const ySR = track(new cv.Mat(rgb.rows * S, rgb.cols * S, cv.CV_32FC1));
      cv.cvtColor(rgb, ycc, cv.COLOR_RGB2YCrCb);
      cv.split(ycc, chans);
      const yPlane = track(chans.get(0));
      yPlane.convertTo(yF, cv.CV_32F, 1 / 255);
      for (let y0 = 0; y0 < rgb.rows; y0 += T) {
        for (let x0 = 0; x0 < rgb.cols; x0 += T) {
          const w = Math.min(T, rgb.cols - x0), h = Math.min(T, rgb.rows - y0);
          const px0 = Math.max(0, x0 - PAD), py0 = Math.max(0, y0 - PAD);
          const px1 = Math.min(rgb.cols, x0 + w + PAD), py1 = Math.min(rgb.rows, y0 + h + PAD);
          const pw = px1 - px0, ph = py1 - py0;
          let roi = null, blob = null, res = null, resMat = null, inner = null, dst = null;
          try {
            roi = yF.roi(new cv.Rect(px0, py0, pw, ph));
            blob = cv.blobFromImage(roi, 1.0, new cv.Size(pw, ph), new cv.Scalar(0), false, false);
            net.setInput(blob);
            res = net.forward();                                   // 1 x 1 x (ph*2) x (pw*2), float32
            resMat = new cv.Mat(ph * S, pw * S, cv.CV_32FC1);
            resMat.data32F.set(res.data32F.subarray(0, ph * S * pw * S));   // both views read after the allocation
            inner = resMat.roi(new cv.Rect((x0 - px0) * S, (y0 - py0) * S, w * S, h * S));
            dst = ySR.roi(new cv.Rect(x0 * S, y0 * S, w * S, h * S));
            inner.copyTo(dst);
          } finally {
            for (const x of [roi, blob, res, resMat, inner, dst]) if (x) x.delete();
          }
        }
        if (onRow) onRow(Math.min(1, (y0 + T) / rgb.rows));
      }
      ySR.convertTo(y8, cv.CV_8U, 255);                           // saturates to 0..255
      cv.resize(ycc, big, new cv.Size(rgb.cols * S, rgb.rows * S), 0, 0, cv.INTER_CUBIC);
      cv.split(big, bigChans);
      const crPlane = track(bigChans.get(1)), cbPlane = track(bigChans.get(2));
      const mv = track(new cv.MatVector());
      mv.push_back(y8); mv.push_back(crPlane); mv.push_back(cbPlane);
      cv.merge(mv, merged);
      out = new cv.Mat();
      cv.cvtColor(merged, out, cv.COLOR_YCrCb2RGB);
      return out;
    } catch (e) { if (out) out.delete(); throw e; } finally {
      for (const x of mats) x.delete();
    }
  }

  /** Load the FSRCNN graph from bytes (worker: fetched from /models/...; Node: read from disk). */
  function loadFSRCNN(cv, bytes) {
    const name = '/fsrcnn-x2.pb';
    try { cv.FS_unlink(name); } catch (_) { /* not there yet */ }
    cv.FS_createDataFile('/', name.slice(1), new Uint8Array(bytes), true, false, false);
    return cv.readNetFromTensorflow(name);
  }

  /**
   * The whole restore: RGBA in, RGBA out. Order: shrink to work size -> detect damage -> inpaint ->
   * denoise -> sharpen -> enlarge.
   * @param {object} [params] page params: only scratches, denoise, sharpen, enlarge are read (see withParams)
   * @param {{net?: object, now?: () => number, onProgress?: (stage: string, fraction: number) => void,
   *   tuned?: object}} [opts] `net` = FSRCNN (optional); `tuned` = overrides of tuned internals (tests/eval only)
   * If FSRCNN throws, the stage falls back to Lanczos: enlargeMethod 'lanczos-x2' and `srError` set.
   * An error thrown by `onProgress` is never treated as an SR failure: `restore` throws it (no fallback).
   * @returns {{ rgba: cv.Mat, scratchesPerMP: number, specksPerMP: number, damaged: boolean, enlargeMethod: string,
   *   srError: string|null, timings: object, params: object, width: number, height: number }}
   */
  function restore(cv, rgba, params, opts) {
    const o = opts || {};
    const p = withParams(params, o.tuned);
    const net = o.net;
    const now = o.now || (() => Date.now());
    const progress = o.onProgress || (() => {});
    const t = {}; let t0 = now();
    const lap = (k) => { const t1 = now(); t[k] = Math.round(t1 - t0); t0 = t1; };
    let rgb = null, work = null, det = null, a = null, b = null, c = null, d = null, out = null;
    try {
      rgb = toRGB(cv, rgba);
      work = limitSize(cv, rgb, p.maxWorkSide); lap('prepare'); progress('detect', 0.1);
      det = detectDamage(cv, work, p); lap('detect'); progress('scratches', 0.25);
      a = p.scratches ? removeScratches(cv, work, det.mask, p.inpaintRadius) : copy(cv, work);
      lap('scratches'); progress('denoise', 0.45);
      b = denoise(cv, a, p.denoise); lap('denoise'); progress('sharpen', 0.6);
      c = sharpen(cv, b, p.sharpen, p.sharpenSigma); lap('sharpen'); progress('enlarge', 0.7);
      let enlargeMethod = 'none', srError = null;
      if (p.enlarge === 2 && net) {
        // Only SR / dnn failures fall back to Lanczos. An error thrown by the caller's progress callback
        // (e.g. the worker's heartbeat) is tagged here and re-thrown, so it fails the job unchanged.
        let progressFailure = null;
        const onRow = (f) => {
          try { progress('enlarge', 0.7 + 0.28 * f); } catch (e) { progressFailure = { error: e }; throw e; }
        };
        try {
          d = superResolveFSRCNN(cv, net, c, 0, onRow);
          enlargeMethod = 'fsrcnn-x2';
        } catch (e) {
          d = null;                                 // superResolveFSRCNN deleted its own Mats
          if (progressFailure) throw progressFailure.error;
          srError = errText(cv, e);
        }
      }
      if (p.enlarge === 2 && !d) { d = enlargeLanczos(cv, c, 2); enlargeMethod = 'lanczos-x2'; progress('enlarge', 0.98); }
      else if (!d) d = copy(cv, c);
      lap('enlarge');
      out = toRGBA(cv, d);
      return { rgba: out, scratchesPerMP: det.scratchesPerMP, specksPerMP: det.specksPerMP, damaged: det.damaged,
        enlargeMethod, srError, timings: t, params: p, width: out.cols, height: out.rows };
    } catch (e) { if (out) out.delete(); throw e; } finally {
      for (const x of [rgb, work, a, b, c, d]) if (x) x.delete();
      if (det) det.mask.delete();
    }
  }

  return { DEFAULTS, USER_KEYS, withParams, errText, lineKernel, toRGB, toRGBA, limitSize, detectDamage, removeScratches,
    denoise, sharpen, enlargeLanczos, superResolveFSRCNN, loadFSRCNN, restore };
});

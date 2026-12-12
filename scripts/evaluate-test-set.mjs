// Score the app's damage detector on test_set/ against the by-eye labels in test_set/labels.json.
// Runs the SHIPPED pipeline (public/js/pipeline.js) with the SHIPPED defaults and the SHIPPED opencv.js,
// exactly as the worker does: decode -> RGBA -> toRGB -> limitSize(maxWorkSide) -> detectDamage.
// Writes public/data/evaluation.json (shown as the confusion table on How it works) and, with --thumbs,
// before/after thumbnails of the two showcased mistakes to public/img/eval/.
// Usage: node scripts/evaluate-test-set.mjs [--thumbs]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadCv, loadNet, pipeline as P, readRGBA, writeImage } from '../tests/helpers/cv.mjs';

export const FRAGILE_MARGIN_PCT = 10;     // a decision within +-10 % of the threshold is flagged fragile
const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100, r4 = (x) => Math.round(x * 10000) / 10000;

/** Score one decoded image (CV_8UC4 Mat, not consumed) with the shipped detector. */
export function scoreImage(cv, rgba, label, params = {}) {
  const p = P.withParams(params);
  const rgb = P.toRGB(cv, rgba), work = P.limitSize(cv, rgb, p.maxWorkSide);
  try {
    const det = P.detectDamage(cv, work, params);
    det.mask.delete();
    const thr = p.damagedScratchesPerMP;
    // the detector counts marks on the detectSide image: mp = its megapixels
    const mp = det.scratches / det.scratchesPerMP || (Math.min(1, p.detectSide / Math.max(work.cols, work.rows)) ** 2 * work.cols * work.rows) / 1e6;
    const thresholdMarks = thr * mp;                            // marks needed to reach the threshold (fractional)
    const needed = Math.ceil(thresholdMarks - 1e-9);            // smallest whole number of marks that is "damaged"
    const marginPct = r1(((det.scratchesPerMP - thr) / thr) * 100);
    // how many marks would have to appear/disappear to flip the decision
    const marksToFlip = det.damaged ? det.scratches - needed + 1 : needed - det.scratches;
    const actual = label.damaged, predicted = det.damaged;
    return {
      width: rgba.cols, height: rgba.rows, actual, predicted,
      outcome: actual ? (predicted ? 'TP' : 'FN') : (predicted ? 'FP' : 'TN'),
      scratches: det.scratches, specks: det.specks,
      scratchesPerMP: r2(det.scratchesPerMP), specksPerMP: r1(det.specksPerMP), marksPerMP: r2(det.scratchesPerMP),
      detectMegapixels: r4(mp), marksNeeded: needed,
      marginPct, marksToFlip,
      marginFragile: Math.abs(marginPct) < FRAGILE_MARGIN_PCT,       // the stated rule: margin under 10 %
      oneMarkFragile: marksToFlip === 1,                             // one mark more or less flips the decision, whatever the current count
      fragile: Math.abs(marginPct) < FRAGILE_MARGIN_PCT || marksToFlip === 1,
      giantFraction: r4(det.giantFraction), droppedComponents: det.droppedComponents,
    };
  } finally { rgb.delete(); work.delete(); }
}

export const HISTORY = [
  {
    step: 'first-run',
    table: { TP: 5, FP: 6, FN: 1, TN: 8 }, metrics: { accuracy: 0.65, precision: 0.455, recall: 0.833 },
    note: 'Pre-review table: 20 labels as first written, pipeline before the review fixes.',
  },
  {
    step: 'after-peer-review',
    changes: [
      { what: 'Photo 11 relabelled clean -> damaged', why: 'Iris (peer review), confirmed by Quinn on a 3x crop: about a dozen white curly hair/dust marks and specks on the wall. The detector had flagged it, so it was counted as a false positive only because our label was wrong.' },
      { what: 'splitLevels 0 is now an explicit default', why: 'Giant components (more than 1 % of the image) are dropped, not split. Measured with splitLevels 5: old labels TP 6 FP 11 FN 0 TN 3; new labels (Photo 11 damaged) TP 7 FP 10 FN 0 TN 3 (accuracy 0.50, precision 0.412, recall 1.0; Photos 12, 14, 15, 18 and 20 go from TN to FP). More false alarms either way, so it stays off.' },
    ],
  },
];

export async function evaluate({ dir = path.join(ROOT, 'test_set'), params = {}, decode = readRGBA } = {}) {
  const cv = await loadCv();
  const { labels, task, revisions } = JSON.parse(fs.readFileSync(path.join(dir, 'labels.json'), 'utf8'));
  const files = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const rows = [];
  for (const file of files) {
    if (!(file in labels)) throw new Error(`no label for ${file}`);
    const rgba = await decode(path.join(dir, file));
    try {
      const s = scoreImage(cv, rgba, labels[file], params);
      const row = { file, ...s, reason: labels[file].reason };
      if (labels[file].changedAfterReview) row.labelChangedAfterReview = labels[file].changedAfterReview;
      rows.push(row);
    } finally { rgba.delete(); }
  }
  const n = (o) => rows.filter((r) => r.outcome === o).length;
  const TP = n('TP'), FP = n('FP'), FN = n('FN'), TN = n('TN');
  const r3 = (x) => Math.round(x * 1000) / 1000;
  const thr = P.withParams(params).damagedScratchesPerMP;
  return {
    task, positive: 'damaged', images: rows.length,
    decisionRule: `damaged if scratches per megapixel >= ${thr}`,
    params: P.withParams(params),
    confusion: { TP, FP, FN, TN },
    metrics: { accuracy: r3((TP + TN) / rows.length), precision: TP + FP ? r3(TP / (TP + FP)) : null, recall: TP + FN ? r3(TP / (TP + FN)) : null },
    fragile: {
      rule: `fragile = margin to the ${thr} marks/MP threshold under ${FRAGILE_MARGIN_PCT} % (marginFragile), or one mark more/less flips the decision, whatever the current count (oneMarkFragile: marksToFlip === 1)`,
      files: rows.filter((r) => r.fragile).map((r) => r.file),
      marginUnder10Pct: rows.filter((r) => r.marginFragile).map((r) => r.file),
      decidedByOneMark: rows.filter((r) => r.oneMarkFragile).map((r) => r.file),
    },
    labelRevisions: revisions ?? [],
    history: HISTORY,
    rows,
  };
}

/** Decode with the BROWSER's decoder (createImageBitmap + canvas, as main.js does) in headless Chromium and score
 *  those pixels with the same Node code. Returns per-file { decisionMatches, ... } against `nodeRows`. */
export async function browserDecoderCheck(nodeRows, files, { dir = path.join(ROOT, 'test_set'), port = Number(process.env.EVAL_PORT ?? 8210) } = {}) {
  const { createRequire } = await import('node:module');
  const { chromium } = createRequire(import.meta.url)('playwright');
  const { startServer } = await import('./serve.mjs');
  const cv = await loadCv();
  const labels = JSON.parse(fs.readFileSync(path.join(dir, 'labels.json'), 'utf8')).labels;
  const srv = await startServer({ port });
  const browser = await chromium.launch();
  const out = [];
  try {
    const page = await browser.newPage();
    await page.goto(srv.url + '/resources.html');
    for (const file of files) {
      const b64 = fs.readFileSync(path.join(dir, file)).toString('base64');
      const mime = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[file.split('.').pop().toLowerCase()];
      // same call as main.js loadPhoto(): createImageBitmap(blob, { imageOrientation: 'from-image' }), then drawImage + getImageData
      const px = await page.evaluate(async ({ b64, mime }) => {
        const bin = atob(b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        const bmp = await createImageBitmap(new Blob([u8], { type: mime }), { imageOrientation: 'from-image' });
        const c = new OffscreenCanvas(bmp.width, bmp.height); const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(bmp, 0, 0); const d = ctx.getImageData(0, 0, bmp.width, bmp.height);
        let s = ''; const CH = 0x8000; for (let i = 0; i < d.data.length; i += CH) s += String.fromCharCode(...d.data.subarray(i, i + CH));
        return { w: bmp.width, h: bmp.height, b64: btoa(s) };
      }, { b64, mime });
      const buf = Buffer.from(px.b64, 'base64');
      const m = new cv.Mat(px.h, px.w, cv.CV_8UC4); m.data.set(buf);
      const nodeM = await readRGBA(path.join(dir, file));
      try {
        const s = scoreImage(cv, m, labels[file]);
        let sum = 0, max = 0;
        if (nodeM.rows === px.h && nodeM.cols === px.w) for (let i = 0; i < buf.length; i++) { if (i % 4 === 3) continue; const d = Math.abs(buf[i] - nodeM.data[i]); sum += d; if (d > max) max = d; }
        const nr = nodeRows.find((r) => r.file === file);
        out.push({ file, sameSize: nodeM.rows === px.h && nodeM.cols === px.w, meanAbsPixelDiff: r4(sum / (px.w * px.h * 3)), maxAbsPixelDiff: max,
          node: { scratches: nr.scratches, scratchesPerMP: nr.scratchesPerMP, predicted: nr.predicted },
          browser: { scratches: s.scratches, scratchesPerMP: s.scratchesPerMP, predicted: s.predicted },
          decisionMatches: s.predicted === nr.predicted, countMatches: s.scratches === nr.scratches });
      } finally { m.delete(); nodeM.delete(); }
    }
  } finally { await browser.close(); await srv.close(); }
  return out;
}

// Before/after thumbnails for a showcased image: original, defect mask overlay, restored.
export async function thumbs(file, slug, outDir = path.join(ROOT, 'public/img/eval')) {
  const cv = await loadCv(); const net = await loadNet();
  const rgba = await readRGBA(path.join(ROOT, 'test_set', file));
  const rgb = P.toRGB(cv, rgba), work = P.limitSize(cv, rgb, P.DEFAULTS.maxWorkSide);
  const det = P.detectDamage(cv, work, {});
  const overlay = new cv.Mat(); work.copyTo(overlay);
  const red = new cv.Mat(work.rows, work.cols, cv.CV_8UC3, new cv.Scalar(255, 0, 0));
  const res = P.restore(cv, rgba, {}, { net });
  const resRGB = P.toRGB(cv, res.rgba);
  try {
    red.copyTo(overlay, det.mask);
    fs.mkdirSync(outDir, { recursive: true });
    await writeImage(work, path.join(outDir, `${slug}-before.jpg`), { width: 480 });
    await writeImage(overlay, path.join(outDir, `${slug}-mask.jpg`), { width: 480 });
    await writeImage(resRGB, path.join(outDir, `${slug}-after.jpg`), { width: 480 });
  } finally { for (const m of [rgba, rgb, work, det.mask, overlay, red, res.rgba, resRGB]) m.delete(); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const result = await evaluate();
  // The two showcased mistakes: one FP and one FN. Keep the previously shown ones while they are still wrong.
  const prefer = { FP: 'Photo 7.jpg', FN: 'The Lost Cyclist.jpg' };
  const picks = ['FP', 'FN'].map((o) => result.rows.find((r) => r.outcome === o && r.file === prefer[o]) ?? result.rows.find((r) => r.outcome === o)).filter(Boolean);
  result.showcase = picks.map((r) => ({
    file: r.file, outcome: r.outcome, slug: r.file.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-(jpe?g|png|webp)$/, ''),
    scratches: r.scratches, scratchesPerMP: r.scratchesPerMP, specksPerMP: r.specksPerMP, giantFraction: r.giantFraction, marginPct: r.marginPct,
  }));
  if (process.argv.includes('--thumbs')) for (const s of result.showcase) await thumbs(s.file, s.slug);
  if (process.argv.includes('--browser')) {
    const files = result.rows.map((r) => r.file);
    const checks = await browserDecoderCheck(result.rows, files);
    result.decoderCheck = {
      what: 'Same detector code on pixels from the browser decoder (headless Chromium createImageBitmap + canvas, as main.js does) versus sharp in Node.',
      photo3: checks.find((c) => c.file === 'Photo 3.jpg'),
      allDecisionsMatch: checks.every((c) => c.decisionMatches), allCountsMatch: checks.every((c) => c.countMatches),
      mismatches: checks.filter((c) => !c.decisionMatches || !c.countMatches).map((c) => c.file),
      perFile: checks,
    };
  } else if (fs.existsSync(path.join(ROOT, 'public/data/evaluation.json'))) {
    // keep the last browser check (it takes a Chromium launch) unless it is re-run with --browser
    const old = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/evaluation.json'), 'utf8'));
    if (old.decoderCheck) result.decoderCheck = old.decoderCheck;
  }
  result.generatedBy = 'node scripts/evaluate-test-set.mjs --thumbs --browser';
  fs.mkdirSync(path.join(ROOT, 'public/data'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'public/data/evaluation.json'), JSON.stringify(result, null, 2) + '\n');
  console.table(result.rows.map(({ file, actual, predicted, scratches, scratchesPerMP, specksPerMP, marginPct, marksToFlip, giantFraction, fragile, outcome }) => ({ file, actual, predicted, scratches, scratchesPerMP, specksPerMP, marginPct, marksToFlip, giantFraction, fragile, outcome })));
  console.log(result.confusion, result.metrics, 'fragile:', result.fragile.files, result.showcase);
  if (result.decoderCheck) console.log('decoder check:', result.decoderCheck.photo3, 'all decisions match:', result.decoderCheck.allDecisionsMatch, 'mismatches:', result.decoderCheck.mismatches);
}

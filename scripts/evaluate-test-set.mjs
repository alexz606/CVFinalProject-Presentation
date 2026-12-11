// Score the app's damage detector on test_set/ against the by-eye labels in test_set/labels.json.
// Runs the SHIPPED pipeline (public/js/pipeline.js) with the SHIPPED defaults and the SHIPPED opencv.js,
// exactly as the worker does: decode -> RGBA -> toRGB -> limitSize(maxWorkSide) -> detectDamage.
// Writes public/data/evaluation.json (shown as the confusion table on How it works) and, with --thumbs,
// before/after thumbnails of the two showcased mistakes to public/img/eval/.
// Usage: node scripts/evaluate-test-set.mjs [--thumbs]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadCv, loadNet, pipeline as P, readRGBA, writeImage } from '../tests/helpers/cv.mjs';

export async function evaluate({ dir = path.join(ROOT, 'test_set'), params = {} } = {}) {
  const cv = await loadCv();
  const { labels, task } = JSON.parse(fs.readFileSync(path.join(dir, 'labels.json'), 'utf8'));
  const files = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const rows = [];
  for (const file of files) {
    if (!(file in labels)) throw new Error(`no label for ${file}`);
    const rgba = await readRGBA(path.join(dir, file));
    const rgb = P.toRGB(cv, rgba), work = P.limitSize(cv, rgb, P.withParams(params).maxWorkSide);
    try {
      const det = P.detectDamage(cv, work, params);
      det.mask.delete();
      const actual = labels[file].damaged, predicted = det.damaged;
      const outcome = actual ? (predicted ? 'TP' : 'FN') : (predicted ? 'FP' : 'TN');
      rows.push({ file, width: rgba.cols, height: rgba.rows, actual, predicted, scratchesPerMP: +det.scratchesPerMP.toFixed(2), specksPerMP: +det.specksPerMP.toFixed(1), outcome, reason: labels[file].reason });
    } finally { rgba.delete(); rgb.delete(); work.delete(); }
  }
  const n = (o) => rows.filter((r) => r.outcome === o).length;
  const TP = n('TP'), FP = n('FP'), FN = n('FN'), TN = n('TN');
  const r3 = (x) => Math.round(x * 1000) / 1000;
  return {
    task, positive: 'damaged', images: rows.length,
    decisionRule: `damaged if scratches per megapixel >= ${P.withParams(params).damagedScratchesPerMP}`,
    params: P.withParams(params),
    confusion: { TP, FP, FN, TN },
    metrics: { accuracy: r3((TP + TN) / rows.length), precision: TP + FP ? r3(TP / (TP + FP)) : null, recall: TP + FN ? r3(TP / (TP + FN)) : null },
    rows,
  };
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
  // The two showcased mistakes: the first FP and the first FN (by file order), if any.
  const picks = ['FP', 'FN'].map((o) => result.rows.find((r) => r.outcome === o)).filter(Boolean);
  result.showcase = picks.map((r) => ({ file: r.file, outcome: r.outcome, slug: r.file.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-(jpe?g|png|webp)$/, '') }));
  if (process.argv.includes('--thumbs')) for (const s of result.showcase) await thumbs(s.file, s.slug);
  result.generatedBy = 'node scripts/evaluate-test-set.mjs';
  fs.mkdirSync(path.join(ROOT, 'public/data'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'public/data/evaluation.json'), JSON.stringify(result, null, 2) + '\n');
  console.table(result.rows.map(({ file, actual, predicted, scratchesPerMP, specksPerMP, outcome }) => ({ file, actual, predicted, scratchesPerMP, specksPerMP, outcome })));
  console.log(result.confusion, result.metrics, result.showcase);
}

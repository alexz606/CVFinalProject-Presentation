// The How it works numbers are reproducible from the shipped pipeline (owner: qa-test-engineer).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { evaluate } from '../../scripts/evaluate-test-set.mjs';

const published = JSON.parse(fs.readFileSync('public/data/evaluation.json', 'utf8'));
const labels = JSON.parse(fs.readFileSync('test_set/labels.json', 'utf8')).labels;

test('every test_set image has a label with a reason', () => {
  const imgs = fs.readdirSync('test_set').filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
  assert.equal(imgs.length, 20);
  for (const f of imgs) { assert.equal(typeof labels[f]?.damaged, 'boolean', f); assert.ok(labels[f].reason.length > 10, f); }
});

test('re-running the shipped detector reproduces the published confusion table', { timeout: 300_000 }, async () => {
  const fresh = await evaluate();
  assert.deepEqual(fresh.confusion, published.confusion);
  assert.deepEqual(fresh.metrics, published.metrics);
  assert.deepEqual(fresh.rows.map((r) => [r.file, r.outcome]), published.rows.map((r) => [r.file, r.outcome]));
  // the new per-photo evidence reproduces too (raw counts, margin, giant fraction, fragile flags)
  const keys = ['scratches', 'specks', 'scratchesPerMP', 'specksPerMP', 'marginPct', 'marksToFlip', 'giantFraction', 'fragile'];
  assert.deepEqual(fresh.rows.map((r) => keys.map((k) => r[k])), published.rows.map((r) => keys.map((k) => r[k])));
  assert.deepEqual(fresh.fragile, published.fragile);
  const { TP, FP, FN, TN } = fresh.confusion;
  assert.equal(TP + FP + FN + TN, 20);
});

test('the shipped defaults drop giant components (splitLevels 0) and the table after review is TP6 FP5 FN1 TN8', () => {
  assert.equal(published.params.splitLevels, 0);
  assert.deepEqual(published.confusion, { TP: 6, FP: 5, FN: 1, TN: 8 });
  assert.deepEqual(published.metrics, { accuracy: 0.7, precision: 0.545, recall: 0.857 });
});

test('Photo 11 is labelled damaged AFTER review, and the original label and reasons are kept', () => {
  const l = labels['Photo 11.jpg'];
  assert.equal(l.damaged, true);
  assert.equal(l.changedAfterReview.originalDamaged, false);
  assert.ok(l.changedAfterReview.originalReason.length > 10 && l.changedAfterReview.reviewerReason.length > 10);
  assert.deepEqual(Object.entries(labels).filter(([, v]) => v.changedAfterReview).map(([k]) => k), ['Photo 11.jpg']);
  const row = published.rows.find((r) => r.file === 'Photo 11.jpg');
  assert.equal(row.outcome, 'TP');
  assert.equal(row.labelChangedAfterReview.originalDamaged, false);
});

test('history keeps the pre-review table (TP5 FP6 FN1 TN8) and says why it changed', () => {
  const [first, second] = published.history;
  assert.deepEqual(first.table, { TP: 5, FP: 6, FN: 1, TN: 8 });
  assert.match(JSON.stringify(second.changes), /Photo 11/);
  assert.equal(published.labelRevisions[0].file, 'Photo 11.jpg');
});

test('every row carries counts, margin and giantFraction; the margin is consistent with the 3.5/MP rule', () => {
  const thr = published.params.damagedScratchesPerMP;
  for (const r of published.rows) {
    for (const k of ['scratches', 'specks', 'scratchesPerMP', 'specksPerMP', 'marginPct', 'giantFraction', 'marksToFlip', 'fragile']) assert.notEqual(r[k], undefined, `${r.file}.${k}`);
    assert.ok(r.giantFraction >= 0 && r.giantFraction <= 1, r.file);
    assert.ok(Math.abs(r.marginPct - ((r.scratchesPerMP - thr) / thr) * 100) < 0.2, `${r.file} margin`);
    assert.equal(r.predicted, r.scratchesPerMP >= thr, `${r.file}: predicted follows the threshold`);
    assert.equal(r.marginPct >= 0, r.predicted, `${r.file}: margin sign = decision`);
    assert.equal(r.marginFragile, Math.abs(r.marginPct) < 10, r.file);
  }
});

test('fragile photos: Photos 3, 4, 14, 19 (Iris) are flagged; Photo 3 is decided by one mark with a 0.3 % margin', () => {
  for (const f of ['Photo 3.jpg', 'Photo 4.png', 'Photo 14.png', 'Photo 19.jpeg']) assert.ok(published.fragile.files.includes(f), f);
  const p3 = published.rows.find((r) => r.file === 'Photo 3.jpg');
  assert.equal(p3.scratches, 1); assert.equal(p3.marksToFlip, 1); assert.ok(Math.abs(p3.marginPct) < 1);
  for (const f of ['Photo 3.jpg', 'Photo 4.png', 'Photo 19.jpeg']) assert.ok(published.fragile.marginUnder10Pct.includes(f), f);
});

test('fragile rule: one mark flips the decision (marksToFlip 1) even with 0 marks: Photos 6, 15, 17, 18, 20 are flagged', () => {
  for (const f of ['Photo 6.jpg', 'Photo 15.jpg', 'Photo 17.webp', 'Photo 18.jpg', 'Photo 20.jpg']) {
    assert.ok(published.fragile.decidedByOneMark.includes(f), `${f} decidedByOneMark`);
    assert.ok(published.fragile.files.includes(f), `${f} fragile.files`);
    assert.equal(published.rows.find((r) => r.file === f).marksToFlip, 1, f);
  }
  for (const r of published.rows) {
    assert.equal(r.oneMarkFragile, r.marksToFlip === 1, `${r.file} oneMarkFragile`);
    assert.equal(r.fragile, r.marginFragile || r.oneMarkFragile, `${r.file} fragile`);
  }
  assert.equal(published.fragile.files.length, 11);
});

test('browser decoder check: decisions match Node (sharp) for Photo 3 and every other photo', () => {
  const d = published.decoderCheck;
  assert.equal(d.photo3.file, 'Photo 3.jpg');
  assert.equal(d.photo3.decisionMatches, true);
  assert.equal(d.allDecisionsMatch, true);
  assert.equal(d.perFile.length, 20);
});

test('the two showcased mistakes are one FP and one FN, with before/mask/after thumbnails', () => {
  assert.deepEqual(published.showcase.map((s) => s.outcome).sort(), ['FN', 'FP']);
  for (const s of published.showcase) assert.equal(published.rows.find((r) => r.file === s.file).outcome, s.outcome);
  for (const s of published.showcase) for (const k of ['before', 'mask', 'after'])
    assert.ok(fs.statSync(`public/img/eval/${s.slug}-${k}.jpg`).size > 5000, `${s.slug}-${k}`);
  const html = fs.readFileSync('public/how-it-works.html', 'utf8');
  for (const s of published.showcase) assert.ok(html.includes(`/img/eval/${s.slug}-before.jpg`), s.slug);
});

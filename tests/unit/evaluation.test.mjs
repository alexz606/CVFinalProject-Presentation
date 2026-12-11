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
  const { TP, FP, FN, TN } = fresh.confusion;
  assert.equal(TP + FP + FN + TN, 20);
});

test('the two showcased mistakes are one FP and one FN, with before/mask/after thumbnails', () => {
  assert.deepEqual(published.showcase.map((s) => s.outcome).sort(), ['FN', 'FP']);
  for (const s of published.showcase) for (const k of ['before', 'mask', 'after'])
    assert.ok(fs.statSync(`public/img/eval/${s.slug}-${k}.jpg`).size > 5000, `${s.slug}-${k}`);
  const html = fs.readFileSync('public/how-it-works.html', 'utf8');
  for (const s of published.showcase) assert.ok(html.includes(`/img/eval/${s.slug}-before.jpg`), s.slug);
});

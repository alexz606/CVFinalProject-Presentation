import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lintFile } from '../01-docs-linter/lint-docs.mjs';

const file = (p) => fileURLToPath(new URL(p, import.meta.url));
const contract = fs.readFileSync(file('./worker-protocol.md'), 'utf8');
const demo = fs.readFileSync(file('./demo-script.md'), 'utf8');

// Parse "| type | field | type | required | meaning |" tables into { type: Set(fields) }.
function tableSpec(md, section) {
  const body = md.split(`## ${section}`)[1].split('\n## ')[0];
  const spec = {};
  for (const line of body.split('\n')) {
    const c = line.split('|').slice(1, -1).map((x) => x.trim());
    if (c.length !== 5 || c[0] === 'type' || /^-+$/.test(c[0])) continue;
    (spec[c[0]] ??= new Set()).add(c[1]);
  }
  return { spec, examples: [...body.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1])) };
}

test('both documents pass the docs linter', () => {
  assert.deepEqual(lintFile(file('./worker-protocol.md')), []);
  assert.deepEqual(lintFile(file('./demo-script.md')), []);
});

test('every JSON example in the contract has exactly the fields its table defines', () => {
  for (const section of ['Page → worker', 'Worker → page']) {
    const { spec, examples } = tableSpec(contract, section);
    assert.ok(examples.length > 0, section);
    for (const ex of examples) {
      const fields = new Set(Object.keys(ex).filter((k) => k !== 'type'));
      assert.deepEqual([...fields].sort(), [...spec[ex.type]].sort(), `${section} ${ex.type}`);
    }
  }
  const { spec } = tableSpec(contract, 'Worker → page');
  assert.deepEqual(Object.keys(spec), ['ready', 'progress', 'result', 'error']);
});

test('the demo fits 8 minutes, every live step has a fallback, numbers match the QA suite', () => {
  const rows = demo.split('\n').filter((l) => /^\| \d+:\d\d–\d+:\d\d/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  const sec = (t) => { const [m, s] = t.split(':').map(Number); return m * 60 + s; };
  let cursor = 0;
  for (const [time] of rows) { const [a, b] = time.split('–').map(sec); assert.equal(a, cursor, `gap or overlap at ${time}`); cursor = b; }
  assert.equal(cursor, 8 * 60);
  for (const [time, , doIt, fallback] of rows)
    if (/Restore|Take photo|reload/i.test(doIt)) assert.notEqual(fallback, 'n/a', `live step at ${time} needs a fallback`);
  const qa = fs.readFileSync(file('../../../qa-test-engineer/examples/01-pipeline-unit-and-quality/pipeline.test.mjs'), 'utf8');
  assert.match(qa, /18\.29 → 47\.63 dB overall, 4\.14 → 35\.52 dB/);
  assert.match(demo, /18\.29 → 47\.63 dB overall, 4\.14 → 35\.52 dB/);
  assert.equal(fs.statSync(file('../../../.cache/opencv.js')).size.toLocaleString('en-US'), '10,872,779');
});

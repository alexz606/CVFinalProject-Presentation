import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { planBatches } from './plan-batches.mjs';

const agents = readdirSync(new URL('../../../../.claude/agents/', import.meta.url)).map((f) => f.replace(/\.md$/, ''));
const tasks = JSON.parse(readFileSync(new URL('./build-phase.json', import.meta.url), 'utf8'));

test('Build phase: contracts first, all in parallel; app.js writers never share a batch', () => {
  const batches = planBatches(tasks, { agents });
  assert.deepEqual(batches, [
    ['worker-protocol', 'storage-api', 'design-tokens', 'pipeline-params', 'flows'],  // 5 agents in one message
    ['worker-runtime', 'pipeline', 'scan-store', 'styles', 'ui-shell'],
    ['wire-worker', 'headers', 'unit-tests'],   // wire-library also ready but shares public/js/app.js
    ['wire-library', 'csp-review'],
    ['e2e'],
  ]);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  for (const b of batches) {
    const files = b.flatMap((id) => byId.get(id).files);
    assert.equal(new Set(files).size, files.length, `file owned twice in batch ${b}`);
  }
});

test('batch size is capped (documented: at least 20 subagents at once)', () => {
  const many = Array.from({ length: 45 }, (_, i) => ({ id: `t${i}`, owner: 'qa-test-engineer', files: [`f${i}`] }));
  assert.deepEqual(planBatches(many).map((b) => b.length), [20, 20, 5]);
});

test('bad plans are rejected before anything is launched', () => {
  assert.throws(() => planBatches([{ id: 'a', owner: 'nobody' }], { agents }), /unknown owner/);
  assert.throws(() => planBatches([{ id: 'a' }]), /exactly one owner/);
  assert.throws(() => planBatches([{ id: 'a', owner: 'x', deps: ['b'] }, { id: 'b', owner: 'x', deps: ['a'] }]), /cycle among: a, b/);
});

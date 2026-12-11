import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parse } from 'yaml';

const text = fs.readFileSync(new URL('./ci.yml', import.meta.url), 'utf8');

export function checkWorkflow(wf, raw) {
  const problems = [];
  const on = wf.on ?? wf[true];                       // YAML 1.1 parsers turn a bare `on` into true
  if (!on?.push?.branches?.includes('main')) problems.push('not triggered on push to main');
  if (!on?.pull_request) problems.push('not triggered on pull_request');
  if (wf.permissions?.contents !== 'read') problems.push('token permissions not restricted to contents: read');
  for (const [id, job] of Object.entries(wf.jobs ?? {})) {
    if (!Number.isInteger(job['timeout-minutes'])) problems.push(`${id}: no timeout-minutes (a hung test would block for hours)`);
    const uses = job.steps.map((s) => s.uses).filter(Boolean);
    if (!uses.some((u) => u.startsWith('actions/checkout@'))) problems.push(`${id}: no actions/checkout`);
    const node = job.steps.find((s) => s.uses?.startsWith('actions/setup-node@'));
    if (!node || node.with?.cache !== 'npm') problems.push(`${id}: setup-node without npm cache`);
    if (!job.steps.some((s) => s.run === 'npm ci')) problems.push(`${id}: use npm ci (lockfile) not npm install`);
    for (const s of job.steps) if (/netlify\s+deploy/.test(s.run ?? '')) problems.push(`${id}: deploys from CI (production publish is a gated manual step)`);
  }
  if (/secrets\./.test(raw)) problems.push('workflow references secrets: this project has no API keys');
  return problems;
}

test('our CI workflow parses and follows the project rules', () => {
  const wf = parse(text);
  assert.deepEqual(checkWorkflow(wf, text), []);
  assert.deepEqual(Object.keys(wf.jobs), ['unit', 'headers', 'e2e']);
  assert.deepEqual(wf.jobs.e2e.needs, ['unit']);
});

test('the checker catches a risky workflow', () => {
  const bad = text.replace(/\n {4}timeout-minutes: 20/, '').replace('- run: npm ci', '- run: npm install')
    + '      - run: npx netlify deploy --prod --auth ${{ secrets.NETLIFY_AUTH_TOKEN }}\n';
  const p = checkWorkflow(parse(bad), bad);
  assert.ok(p.includes('e2e: no timeout-minutes (a hung test would block for hours)'));
  assert.ok(p.includes('unit: use npm ci (lockfile) not npm install'));
  assert.ok(p.includes('e2e: deploys from CI (production publish is a gated manual step)'));
  assert.ok(p.includes('workflow references secrets: this project has no API keys'));
});

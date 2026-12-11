import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkRetro } from './check-retro.mjs';

const root = fileURLToPath(new URL('../../../../', import.meta.url));

test('the real retrospective is complete: owners exist and every proof is on disk', () => {
  const md = readFileSync(new URL('./retro-knowledge-build.md', import.meta.url), 'utf8');
  assert.deepEqual(checkRetro(md, root), []);
});

test('an unowned or unproven finding is rejected', () => {
  const md = `| Signal | Cause | Fix | Owner | Proof |\n|---|---|---|---|---|\n| slow | ? | later | bob | knowledge/nope |\n| x | y | z | meta-agent | |`;
  assert.deepEqual(checkRetro(md, root), [
    'row 1: owner "bob" is not an agent in .claude/agents',
    'row 1: proof knowledge/nope does not exist',
    'row 2: every cell is required',
  ]);
});

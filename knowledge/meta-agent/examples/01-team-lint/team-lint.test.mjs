import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { lintTeam } from './team-lint.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

test('a well-formed team passes', () => {
  assert.deepEqual(lintTeam(here('fixtures/good')), []);
});

test('each documented mistake is caught', () => {
  const errs = lintTeam(here('fixtures/bad')).join('\n');
  for (const want of [
    "name can't contain ':'",                 // sub-agents: "Names can't contain `:`."
    'only orchestrator may have the Agent tool', // our rule: experts hand off through the lead
    "can't preload manual-only",              // sub-agents: can't preload disable-model-invocation skills
    'skill missing-skill does not exist',
    'skill demo-skill metadata does not name this agent',
    'missing "## Before you answer"',
    'no HANDOFF block',
    'no tools field, so it inherits every tool', // sub-agents: "Inherits every tool … if omitted."
    'must point to knowledge/inherits/',
    'unknown model "gpt-4"',            // sub-agents: sonnet, opus, haiku, fable, a full ID or inherit
  ]) assert.ok(errs.includes(want), `expected: ${want}\n--- got:\n${errs}`);
});

test('the real team passes, including models and personalities', () => {
  const errs = lintTeam(here('../../../../'), { knowledgeDir: here('../../../'), models: ['opus', 'sonnet', 'haiku'] });
  assert.deepEqual(errs, []);
});

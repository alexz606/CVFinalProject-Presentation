import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { githubSlug, lintFile, lintPaths } from './lint-docs.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

test("githubSlug follows GitHub's documented anchor rules", () => {
  assert.equal(githubSlug('Section Links'), 'section-links');                       // lower-case, space → -
  assert.equal(githubSlug('5. The functions the user listed'), '5-the-functions-the-user-listed');
  assert.equal(githubSlug('Using `FooBar` interface'), 'using-foobar-interface');  // markup removed
  assert.equal(githubSlug('_italics_ and **bold**'), 'italics-and-bold');
  assert.equal(githubSlug("What's new? (2026)"), 'whats-new-2026');               // punctuation removed
  const seen = new Map();
  assert.deepEqual(['Notes', 'Notes', 'Notes'].map((h) => githubSlug(h, seen)), ['notes', 'notes-1', 'notes-2']);
});

test('every rule fires on the bad fixture', () => {
  const p = lintFile(here('./fixtures/bad.md')).map((x) => x.replace(/^.*bad\.md:/, ''));
  for (const expected of [
    '4: single subsection under "Setup" (use two or more, or none)',
    '4: bumping heads: "Setup" has no text before its subheading',
    '8: heading level skipped (h2 → h4)',
    '10: directional/vague link text (MDN accessible language)',
    '12: broken link ./does-not-exist.md',
    '12: missing anchor #nowhere in this file',
    '17: consecutive alerts',
    '20: more than two alerts (3)',
  ]) assert.ok(p.includes(expected), `expected "${expected}" in:\n${p.join('\n')}`);
  assert.ok(p.some((x) => x.endsWith('unclosed code fence')));
  assert.ok(!p.some((x) => x.includes('#usage')), 'a valid anchor is not flagged');
});

test('all knowledge notes, the research docs and CLAUDE.md pass', () => {
  const root = here('../../../../');
  const { files, problems } = lintPaths([root + 'knowledge', root + 'docs', root + 'CLAUDE.md']);
  assert.deepEqual(problems, []);
  assert.ok(files.length > 80, `${files.length} files checked`);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lintFile } from '../01-docs-linter/lint-docs.mjs';

const file = fileURLToPath(new URL('./help-troubleshooting.md', import.meta.url));
const text = fs.readFileSync(file, 'utf8');
const kb = (p) => fs.readFileSync(fileURLToPath(new URL('../../../' + p, import.meta.url)), 'utf8');

test('passes the docs linter', () => assert.deepEqual(lintFile(file), []));

test('uses plain words for end users (no developer jargon)', () => {
  for (const word of ['IndexedDB API', 'WebAssembly', 'Wasm', 'worker', 'cv.Mat', 'onversionchange', 'transaction', 'heap'])
    assert.ok(!new RegExp(`\\b${word}\\b`, 'i').test(text.replace(/\*\*IndexedDB\*\*/g, '')), `jargon: ${word}`);
});

test('every DevTools label matches the official Chrome page (as recorded in the IndexedDB knowledge)', () => {
  const devtoolsNote = kb('indexeddb-expert/docs/07-chrome-devtools-indexeddb.md');
  for (const label of ['Application', 'IndexedDB', 'Delete database', 'Clear site data'])
    assert.ok(text.includes(`**${label}**`) && devtoolsNote.includes(label), label);
  assert.ok(text.includes('photo-restorer'), 'names the real database');
  assert.equal(kb('indexeddb-expert/examples/_lib/scan-store.js').match(/DB_NAME = '([^']+)'/)[1], 'photo-restorer');
});

test('facts agree with the knowledge base', () => {
  assert.match(kb('indexeddb-expert/docs/06-storage-quotas-persistence.md'), /last seven days of browser use/);
  assert.match(text, /seven days/);
  assert.match(text, /about 11 MB/);            // opencv.js 4.12 = 10,872,779 bytes
  assert.equal((text.match(/> \[!/g) ?? []).length, 1, 'one alert, on the destructive step');
});

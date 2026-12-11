import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateStates } from './validate-states.mjs';

const table = JSON.parse(fs.readFileSync(new URL('./editor-states.json', import.meta.url)));

test('the editor state table has no holes', () => {
  assert.deepEqual(validateStates(table), []);
  assert.equal(Object.keys(table.states).length, 17);
});

test('the validator catches the classic mistakes', () => {
  const bad = structuredClone(table);
  bad.states.processing.actions = [];                       // no Cancel while processing
  bad.states['decode-error'].actions = [];                  // error without recovery
  bad.states['decode-error'].sees = 'Error. [OK]';
  bad.states.saved.next = [];                               // dead end
  bad.states.orphan = { trigger: 't', sees: 's', actions: ['x'], next: ['empty'] };
  const p = validateStates(bad);
  assert.ok(p.some((m) => m.startsWith('processing: waiting state without Cancel')));
  assert.ok(p.some((m) => m.startsWith('decode-error: error with no recovery')));
  assert.ok(p.some((m) => m.startsWith("decode-error: 'OK' button")));
  assert.ok(p.some((m) => m.startsWith('saved: dead end')));
  assert.ok(p.includes('orphan: unreachable'));
});

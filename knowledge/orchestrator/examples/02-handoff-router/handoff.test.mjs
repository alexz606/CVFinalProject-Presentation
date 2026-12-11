import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { parseHandoff, route } from './handoff.mjs';

const agents = readdirSync(new URL('../../../../.claude/agents/', import.meta.url)).map((f) => f.replace(/\.md$/, ''));

const reply = `I added the worker runtime and a supervisor with a 30 s load timeout.

HANDOFF
status: done
summary: Worker runtime loads opencv.js with cvReady() and answers the ping/restore/cancel messages.
files: public/js/cv-worker.js, public/js/worker-client.js
contracts: docs/contracts/worker-protocol.md (read, unchanged)
checks: node --test tests/unit/worker.test.mjs → 6 pass
next: frontend-engineer: wire the Restore button to WorkerClient.restore()
qa-test-engineer: add the engine-load-failure e2e test
questions: none`;

test('parses the HANDOFF block, including one next per line', () => {
  const h = parseHandoff(reply);
  assert.equal(h.status, 'done');
  assert.deepEqual(h.files, ['public/js/cv-worker.js', 'public/js/worker-client.js']);
  assert.deepEqual(h.next.map((n) => n.agent), ['frontend-engineer', 'qa-test-engineer']);
});

test('routes to each next agent with a self-contained prompt (the lead history is not inherited)', () => {
  const r = route('webassembly-expert', parseHandoff(reply), { agents });
  assert.equal(r.action, 'route');
  assert.equal(r.prompts.length, 2);                                   // both launched in the same message
  const p = r.prompts[0].prompt;
  for (const part of ['Task: wire the Restore button', 'knowledge/frontend-engineer/', 'Worker runtime loads', 'public/js/cv-worker.js', 'worker-protocol.md', '6 pass', 'HANDOFF'])
    assert.ok(p.includes(part), `prompt lacks ${part}`);
});

test('blocked, untested or misrouted hand-offs never go to the next agent', () => {
  const blocked = reply.replace('status: done', 'status: blocked').replace('questions: none', 'questions: Keep 1 GiB heap cap?');
  assert.deepEqual(route('webassembly-expert', parseHandoff(blocked), { agents }), { action: 'ask', reason: 'Keep 1 GiB heap cap?' });
  const untested = reply.replace(/checks: .*/, 'checks: none');
  assert.equal(route('webassembly-expert', parseHandoff(untested), { agents }).action, 'send-back');
  const wrong = reply.replace('frontend-engineer:', 'frontend:');
  assert.throws(() => route('webassembly-expert', parseHandoff(wrong), { agents }), /unknown agent "frontend"/);
  assert.throws(() => parseHandoff(reply.replace(/\ncontracts: .*/, '')), /missing: contracts/);
  assert.equal(route('qa-test-engineer', parseHandoff(reply.replace(/next: [\s\S]*?\nquestions/, 'next: none\nquestions')), { agents }).action, 'done');
});

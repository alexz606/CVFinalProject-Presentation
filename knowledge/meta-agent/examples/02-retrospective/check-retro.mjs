// Check a retrospective table: every finding has all five cells, a real owner and an existing proof.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export function checkRetro(markdown, repoRoot) {
  const agents = new Set(readdirSync(join(repoRoot, '.claude', 'agents')).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)));
  const rows = markdown.split('\n').filter((l) => l.startsWith('|')).map((l) => l.slice(1, -1).split('|').map((c) => c.trim()));
  const [head, , ...body] = rows;
  const errs = [];
  if (head?.join() !== 'Signal,Cause,Fix,Owner,Proof') errs.push('header must be Signal | Cause | Fix | Owner | Proof');
  if (body.length === 0) errs.push('no findings');
  body.forEach((r, i) => {
    const n = `row ${i + 1}`;
    if (r.length !== 5 || r.some((c) => !c)) { errs.push(`${n}: every cell is required`); return; }
    if (!agents.has(r[3])) errs.push(`${n}: owner "${r[3]}" is not an agent in .claude/agents`);
    if (!existsSync(join(repoRoot, r[4]))) errs.push(`${n}: proof ${r[4]} does not exist`);
  });
  return errs;
}

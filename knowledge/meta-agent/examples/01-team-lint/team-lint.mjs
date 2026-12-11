// Lint a Claude Code agent team (.claude/agents + .claude/skills) against the
// documented rules (knowledge/meta-agent/docs/01–02) and this team's own rules.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

export function frontmatter(text) {
  if (!text.startsWith('---\n')) throw new Error('frontmatter must start on line 1');
  const end = text.indexOf('\n---', 4);
  if (end < 0) throw new Error('no closing ---');
  return { data: parse(text.slice(4, end)) ?? {}, body: text.slice(end + 4) };
}

const toolList = (t) => t == null ? null : (Array.isArray(t) ? t : String(t).split(',')).map((s) => s.trim()).filter(Boolean);

/** @returns {string[]} problems (empty = OK) */
export function lintTeam(root, { lead = 'orchestrator', knowledgeDir = null, models = null } = {}) {
  const errs = [];
  const skills = new Map();
  const skRoot = join(root, '.claude', 'skills');
  for (const d of readdirSync(skRoot)) {
    const p = join(skRoot, d, 'SKILL.md');
    if (!existsSync(p)) { errs.push(`skill ${d}: missing SKILL.md`); continue; }
    try {
      const { data } = frontmatter(readFileSync(p, 'utf8'));
      const desc = `${data.description ?? ''}${data.when_to_use ?? ''}`;
      if (!data.description) errs.push(`skill ${d}: no description (Claude falls back to the first line)`);
      if (desc.length > 1536) errs.push(`skill ${d}: description + when_to_use over 1,536 characters (truncated)`);
      if (data.metadata != null && (typeof data.metadata !== 'object' || Array.isArray(data.metadata))) errs.push(`skill ${d}: metadata must be a map`);
      skills.set(data.name ?? d, data);
    } catch (e) { errs.push(`skill ${d}: ${e.message}`); }
  }
  const agRoot = join(root, '.claude', 'agents');
  let descChars = 0;
  for (const f of readdirSync(agRoot).filter((f) => f.endsWith('.md'))) {
    let fm;
    try { fm = frontmatter(readFileSync(join(agRoot, f), 'utf8')); } catch (e) { errs.push(`agent ${f}: ${e.message}`); continue; }
    const { data, body } = fm; const name = data.name;
    if (!name || !data.description) { errs.push(`agent ${f}: name and description are required`); continue; }
    if (name.includes(':') || name.length > 256) errs.push(`agent ${name}: name can't contain ':' (max 256 chars)`);
    descChars += String(data.description).length;
    if (data.model !== undefined && !['opus', 'sonnet', 'haiku', 'fable', 'inherit'].includes(data.model) && !/^claude-/.test(data.model)) errs.push(`agent ${name}: unknown model "${data.model}"`);
    if (models && !models.includes(data.model)) errs.push(`agent ${name}: team rule: model must be one of ${models.join(', ')}`);
    if (models && !/^## Personality\n\nYour name is \*\*\w+\*\*/m.test(body)) errs.push(`agent ${name}: missing "## Personality" with a first name`);
    const tools = toolList(data.tools);
    if (tools === null) errs.push(`agent ${name}: no tools field, so it inherits every tool including Agent`);
    else if (name !== lead && tools.some((t) => t === 'Agent' || t.startsWith('Agent('))) errs.push(`agent ${name}: only ${lead} may have the Agent tool`);
    for (const s of data.skills ?? []) {
      const sk = skills.get(s);
      if (!sk) { errs.push(`agent ${name}: skill ${s} does not exist`); continue; }
      if (sk['disable-model-invocation'] === true) errs.push(`agent ${name}: can't preload ${s} (disable-model-invocation: true)`);
      const m = sk.metadata ?? {};
      if (m.owner !== name && !(m['shared-by'] ?? []).includes(name)) errs.push(`agent ${name}: skill ${s} metadata does not name this agent`);
    }
    if (!/^## Before you answer$/m.test(body)) errs.push(`agent ${name}: missing "## Before you answer" section`);
    else if (!body.includes(`knowledge/${name}/`)) errs.push(`agent ${name}: "Before you answer" must point to knowledge/${name}/`);
    if (knowledgeDir && !existsSync(join(knowledgeDir, name, 'docs'))) errs.push(`agent ${name}: knowledge/${name}/docs/ missing`);
    if (!/^HANDOFF$/m.test(body) && name !== lead) errs.push(`agent ${name}: no HANDOFF block`);
  }
  // Docs: combined descriptions over 15,000 tokens → startup warning. ~4 chars/token is our rough estimate [verify].
  if (descChars / 4 > 15000) errs.push(`combined agent descriptions ≈${Math.round(descChars / 4)} tokens (> 15,000 warns at startup)`);
  return errs;
}

// Parse an expert's HANDOFF block and build the self-contained prompt for the next agent.
// Format: knowledge/orchestrator/docs/03. Context rule (docs/02): the next agent does not inherit
// the lead's conversation, so everything it needs goes in the prompt.
const FIELDS = ['status', 'summary', 'files', 'contracts', 'checks', 'next', 'questions'];
const STATUSES = ['done', 'blocked', 'needs-review'];

export function parseHandoff(reply) {
  const start = reply.lastIndexOf('\nHANDOFF\n');
  if (start < 0) throw new Error('no HANDOFF block');
  const h = {}; let key = null;
  for (const line of reply.slice(start + 9).split('\n')) {
    const m = /^([a-z]+):\s*(.*)$/.exec(line);
    if (m && FIELDS.includes(m[1])) { key = m[1]; h[key] = m[2] ? [m[2]] : []; }
    else if (key && line.trim() && !line.startsWith('```')) h[key].push(line.trim());
  }
  const missing = FIELDS.filter((f) => !(f in h));
  if (missing.length) throw new Error(`HANDOFF missing: ${missing.join(', ')}`);
  const one = (k) => h[k].join(' ');
  const list = (k) => one(k) === 'none' ? [] : h[k].flatMap((v) => v.split(',')).map((s) => s.trim()).filter(Boolean);
  if (!STATUSES.includes(one('status'))) throw new Error(`bad status: ${one('status')}`);
  return {
    status: one('status'), summary: one('summary'), files: list('files'), contracts: one('contracts'),
    checks: one('checks'), questions: one('questions') === 'none' ? '' : one('questions'),
    next: one('next') === 'none' ? [] : h.next.map((l) => { const i = l.indexOf(':'); return { agent: l.slice(0, i).trim(), task: l.slice(i + 1).trim() }; }),
  };
}

/** @returns {{action:'ask'|'send-back'|'done'|'route', reason?:string, prompts?:{agent:string,prompt:string}[]}} */
export function route(from, h, { agents, codeChanged = h.files.some((f) => /\.(m?js|css|html)$/.test(f)) }) {
  if (h.status === 'blocked' || h.questions) return { action: 'ask', reason: h.questions || 'blocked without a question' };
  if (codeChanged && (!h.checks || h.checks === 'none')) return { action: 'send-back', reason: 'code changed but no checks were run' };
  if (h.next.length === 0) return { action: 'done' };
  const prompts = h.next.map(({ agent, task }) => {
    if (!agents.includes(agent)) throw new Error(`next names unknown agent "${agent}"`);
    return { agent, prompt: [
      `Task: ${task}`,
      `Before you answer: read every file in knowledge/${agent}/ first and prefer it over memory.`,
      `Context from ${from}: ${h.summary}`,
      `Files involved: ${h.files.join(', ') || 'none'}`,
      `Contracts: ${h.contracts}`,
      `Checks already run: ${h.checks}`,
      'End your reply with a HANDOFF block.',
    ].join('\n') };
  });
  return { action: 'route', prompts };
}

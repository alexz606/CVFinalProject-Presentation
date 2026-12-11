// Checks a state table for the usual UX holes. Returns a list of problems (empty = good).
export function validateStates(table) {
  const problems = [];
  const names = Object.keys(table.states);
  if (!names.includes(table.initial)) problems.push(`initial state '${table.initial}' missing`);
  for (const [name, s] of Object.entries(table.states)) {
    for (const f of ['trigger', 'sees']) if (!s[f]) problems.push(`${name}: no '${f}'`);
    if (!s.next?.length) problems.push(`${name}: dead end (no exit)`);
    for (const n of s.next ?? []) if (!names.includes(n)) problems.push(`${name}: exits to unknown state '${n}'`);
    const isWait = /ing$/.test(name) || name === 'stalled';
    if (isWait && !['saving'].includes(name) && !s.actions.includes('cancel') && !s.actions.includes('keep-waiting'))
      problems.push(`${name}: waiting state without Cancel (HIG: let people halt processing)`);
    if (/error|denied|full/.test(name) && s.actions.length === 0) problems.push(`${name}: error with no recovery action`);
    if (/error|denied|full/.test(name) && /\bOK\b/.test(s.sees)) problems.push(`${name}: 'OK' button (HIG: use a verb)`);
    if (/\bloading\.\.\.|\bLoading\b/.test(s.sees)) problems.push(`${name}: vague 'Loading' text (HIG)`);
  }
  // every state reachable from the initial one
  const seen = new Set([table.initial]); const queue = [table.initial];
  while (queue.length) for (const n of table.states[queue.shift()]?.next ?? []) if (!seen.has(n)) { seen.add(n); queue.push(n); }
  for (const n of names) if (!seen.has(n)) problems.push(`${n}: unreachable`);
  return problems;
}

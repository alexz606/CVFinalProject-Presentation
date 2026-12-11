// Turn tasks {id, owner, files, deps} into parallel batches (each batch = one message of Agent calls).
// Rules from knowledge/orchestrator/docs/01–02: run every ready task together; no two tasks in a
// batch own the same file; at most `maxPerBatch` (default 20, the documented minimum concurrency).
export function planBatches(tasks, { agents, maxPerBatch = 20 } = {}) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  for (const t of tasks) {
    if (!t.owner) throw new Error(`${t.id}: every task needs exactly one owner`);
    if (agents && !agents.includes(t.owner)) throw new Error(`${t.id}: unknown owner ${t.owner}`);
    for (const d of t.deps ?? []) if (!byId.has(d)) throw new Error(`${t.id}: unknown dependency ${d}`);
  }
  const done = new Set(); const batches = [];
  while (done.size < tasks.length) {
    const ready = tasks.filter((t) => !done.has(t.id) && (t.deps ?? []).every((d) => done.has(d)));
    if (ready.length === 0) throw new Error(`dependency cycle among: ${tasks.filter((t) => !done.has(t.id)).map((t) => t.id).join(', ')}`);
    const batch = []; const claimed = new Map();
    for (const t of ready) {
      if (batch.length === maxPerBatch) break;                         // the rest wait for the next batch
      const clash = (t.files ?? []).find((f) => claimed.has(f));
      if (clash) continue;                                              // same file → next batch, never in parallel
      for (const f of t.files ?? []) claimed.set(f, t.id);
      batch.push(t);
    }
    batch.forEach((t) => done.add(t.id));
    batches.push(batch.map((t) => t.id));
  }
  return batches;
}

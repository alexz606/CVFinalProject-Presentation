// Fills the How it works confusion table from /data/evaluation.json (written by scripts/evaluate-test-set.mjs).
const $ = (id) => document.getElementById(id);
const pct = (x) => (x == null ? 'n/a' : `${Math.round(x * 100)}%`);

async function main() {
  const res = await fetch('/data/evaluation.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`evaluation.json: HTTP ${res.status}`);
  const ev = await res.json();
  const { TP, FP, FN, TN } = ev.confusion;
  $('c-tp').textContent = TP; $('c-fp').textContent = FP; $('c-fn').textContent = FN; $('c-tn').textContent = TN;
  $('m-acc').textContent = pct(ev.metrics.accuracy);
  $('m-prec').textContent = pct(ev.metrics.precision);
  $('m-rec').textContent = pct(ev.metrics.recall);
  $('eval-task').textContent = ev.task;
  $('eval-rule').textContent = String(ev.params.damagedScratchesPerMP);
  $('eval-rows').tBodies[0].replaceChildren(...ev.rows.map((r) => {
    const tr = document.createElement('tr');
    const cells = [r.file, r.actual ? 'damaged' : 'not damaged', r.predicted ? 'damaged' : 'not damaged', r.scratchesPerMP.toFixed(1), r.outcome, r.reason];
    for (const [i, text] of cells.entries()) {
      const td = document.createElement('td'); td.textContent = text;
      if (i === 4) td.className = `outcome-${r.outcome}`;
      tr.append(td);
    }
    return tr;
  }));
  document.body.dataset.evaluation = 'loaded';
}

main().catch((e) => {
  $('metrics').textContent = `Couldn't load the evaluation results (${e.message}).`;
  document.body.dataset.evaluation = 'error';
});

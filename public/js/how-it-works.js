// Fills the How it works evaluation section from /data/evaluation.json (written by scripts/evaluate-test-set.mjs).
const $ = (id) => document.getElementById(id);
const pct = (x) => (x == null ? 'n/a' : `${Math.round(x * 100)}%`);
const label = (damaged) => (damaged ? 'damaged' : 'not damaged');
const photoName = (file) => file.replace(/\.[a-z]+$/i, '').replace(/^PHoto/, 'Photo');
const signed = (n, digits) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(digits)}`;
const table = (t) => `TP ${t.TP}, FP ${t.FP}, FN ${t.FN}, TN ${t.TN}`;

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
    const relabelled = r.labelChangedAfterReview ? ' (relabelled after review)' : '';
    const margin = r.marksPerMP === 0 ? 'no marks' : `${signed(r.marginPct, 1)}%`;
    const cells = [
      photoName(r.file),
      label(r.actual) + relabelled,
      `${label(r.predicted)} (${r.outcome})`,
      String(r.scratches),
      r.marksPerMP.toFixed(2),
      margin,
      r.fragile ? 'yes' : '',
    ];
    const tr = document.createElement('tr');
    for (const [i, text] of cells.entries()) {
      const td = document.createElement('td'); td.textContent = text;
      if (i === 2) td.className = `outcome-${r.outcome}`;
      tr.append(td);
    }
    return tr;
  }));

  const first = ev.history?.[0];
  if (first) {
    $('eval-history').textContent = `History: before peer review the table was ${table(first.table)}. It became ${table(ev.confusion)} only because Photo 11 was relabelled damaged after a reviewer agent spotted white hairs and dust marks in a 3× crop and QA confirmed it. The detector's decision for that photo did not change.`;
  }
  const names = (ev.fragile?.files ?? []).map(photoName);
  if (names.length) $('eval-fragile').textContent = `${names.length} photos (${names.join(', ')})`;
  const needs = {};
  for (const r of ev.rows) needs[r.marksNeeded] = (needs[r.marksNeeded] ?? 0) + 1;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const needParts = Object.keys(needs).map(Number).sort((x, y) => x - y)
    .map((k) => `${plural(k, 'mark')} for ${plural(needs[k], 'photo')}`);
  if (needParts.length) $('eval-needed').textContent = `The number of marks a photo needs to be called damaged varies: ${needParts.join(', ')}.`;
  const d = ev.decoderCheck;
  if (d) {
    const rowOf = (file) => ev.rows.find((r) => r.file === file);
    const diff = (d.perFile ?? []).filter((f) => !f.countMatches)
      .map((f) => `${photoName(f.file)} gives ${f.node.scratches} marks in Node and ${f.browser.scratches} in Chromium`);
    const oneMark = (d.perFile ?? []).filter((f) => !f.countMatches).map((f) => {
      const need = rowOf(f.file)?.marksNeeded;
      return need != null && f.browser.scratches === need ? `${photoName(f.file)} has ${f.browser.scratches} marks and needs exactly ${need} in Chromium (the browser the app ships in), so there one mark decides it, although the Node count of ${f.node.scratches} is not fragile` : null;
    }).filter(Boolean);
    const bitIdentical = d.photo3?.maxAbsPixelDiff === 0 ? ' and the pixels of Photo 3 are identical' : '';
    $('eval-decoder').textContent = `Browsers and Node decode JPEGs slightly differently. We checked: ${d.allDecisionsMatch ? 'all 20 decisions match' : 'some decisions differ'}${bitIdentical}${diff.length ? `; ${diff.join('; ')}${d.allDecisionsMatch ? ' (same decision, smaller margin)' : ''}` : ''}.${oneMark.length ? ` ${oneMark.join('. ')}.` : ''} One-mark photos could still flip between environments.`;
  }
  document.body.dataset.evaluation = 'loaded';
}

main().catch((e) => {
  $('metrics').textContent = `Couldn't load the evaluation results (${e.message}).`;
  document.body.dataset.evaluation = 'error';
});

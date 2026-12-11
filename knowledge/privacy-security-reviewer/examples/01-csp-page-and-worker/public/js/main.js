// Runs under the PAGE CSP. Records what is allowed and what is blocked.
const results = { violations: [] };
document.addEventListener('securitypolicyviolation', (e) => results.violations.push(`${e.effectiveDirective} ${e.blockedURI}`));

try { results.pageEval = String(eval('6 * 7')); } catch (e) { results.pageEval = e.name; }               // must be blocked
try { await fetch('https://tracker.example/collect', { method: 'POST', body: 'photo' }); results.pageFetch = 'sent'; }
catch (e) { results.pageFetch = e.name; }                                                               // connect-src 'self'
const inline = document.createElement('script'); inline.textContent = 'window.inlineRan = true'; document.head.append(inline);

results.camera = await navigator.mediaDevices.getUserMedia({ video: true })
  .then((s) => { s.getTracks().forEach((t) => t.stop()); return 'granted'; }, (e) => e.name);

const worker = new Worker('/js/cv-worker.js');
results.worker = await new Promise((resolve) => {
  const t = setTimeout(() => resolve({ status: 'no answer in 20 s' }), 20000);
  worker.onmessage = (e) => { clearTimeout(t); resolve(e.data); };
  worker.onerror = (e) => { clearTimeout(t); e.preventDefault(); resolve({ status: 'error', message: e.message }); };
});
results.inlineRan = window.inlineRan === true;
window.results = results;

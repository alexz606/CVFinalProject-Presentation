// Validate a site's _headers (+ optional netlify.toml) with Netlify's own parser, then apply project rules.
import { parseAllHeaders } from '@netlify/headers-parser';

export async function loadHeaders({ headersFile, netlifyConfigPath }) {
  return parseAllHeaders({ headersFiles: [headersFile], netlifyConfigPath, minimal: false });
}

// Every rule whose path pattern matches `urlPath` (uses the parser's own forRegExp).
export const rulesFor = (headers, urlPath) => headers.filter((h) => h.forRegExp.test(urlPath));
const get = (values, name) => Object.entries(values).find(([k]) => k.toLowerCase() === name.toLowerCase())?.[1];

export async function validateSite({ headersFile, netlifyConfigPath, vendorFiles = [], workerPath = '/js/cv-worker.js', pagePaths = ['/', '/index.html'] }) {
  const { headers, errors } = await loadHeaders({ headersFile, netlifyConfigPath });
  const problems = errors.map((e) => `parser: ${e.message.split('\n')[0]}`);
  const seen = new Map();                                   // same path + header defined in two rules
  for (const h of headers) for (const name of Object.keys(h.values)) {
    const key = `${h.for} ${name.toLowerCase()}`;
    if (seen.has(key)) problems.push(`${h.for}: ${name} defined twice; the later rule (netlify.toml) wins. Keep headers in one file`);
    seen.set(key, true);
  }
  for (const h of headers) {
    const cc = get(h.values, 'Cache-Control') ?? '';
    if (/immutable/.test(cc) && !h.for.startsWith('/vendor/') && !h.for.startsWith('/models/'))
      problems.push(`${h.for}: 'immutable' outside /vendor or /models (those names change only with a new version)`);
  }
  for (const f of vendorFiles) {
    const immut = rulesFor(headers, f).some((h) => /immutable/.test(get(h.values, 'Cache-Control') ?? ''));
    if (immut && !/-\d+\.\d+\.\d+(?:[.-][\w.-]+)?\.\w+$/.test(f)) problems.push(`${f}: immutable but no version in the file name`);
  }
  const csps = (p) => rulesFor(headers, p).map((h) => get(h.values, 'Content-Security-Policy')).filter(Boolean);
  const w = csps(workerPath);
  if (w.length !== 1) problems.push(`${workerPath}: expected exactly 1 CSP rule, got ${w.length}`);
  else if (!/'unsafe-eval'/.test(w[0])) problems.push(`${workerPath}: worker CSP lacks 'unsafe-eval' (opencv.js uses new Function)`);
  for (const p of pagePaths) {
    const c = csps(p);
    if (c.length !== 1) problems.push(`${p}: expected exactly 1 CSP rule, got ${c.length}`);
    else if (/unsafe-eval|unsafe-inline/.test(c[0])) problems.push(`${p}: page CSP must not allow unsafe-eval/unsafe-inline`);
  }
  for (const p of ['/', '/js/main.js', workerPath, ...vendorFiles]) {
    if (!rulesFor(headers, p).some((h) => /nosniff/i.test(get(h.values, 'X-Content-Type-Options') ?? '')))
      problems.push(`${p}: missing X-Content-Type-Options: nosniff`);
  }
  return { headers, problems };
}

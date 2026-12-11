// Checks the headers in netlify.toml against the project rules, using Netlify's own parser
// (@netlify/headers-parser, the same one scripts/serve.mjs applies locally). Owner: netlify-deploy-engineer.
//
// CLI
//   npm run check:headers                              offline: netlify.toml vs. the files in public/
//   npm run check:headers -- --url <origin>            also HEAD every public URL on a live deploy and
//                                                      compare each header the rules set
//   e.g. npm run check:headers -- --url https://<your-site>.netlify.app
// Exit 0 when every check passes; exit 1 with one FAIL line per problem.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAllHeaders } from '@netlify/headers-parser';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PUBLIC_DIR = path.join(ROOT, 'public');
export const CONFIG_PATH = path.join(ROOT, 'netlify.toml');
export const WORKER = '/js/cv-worker.js';

// Paths that do not exist yet but must already follow the rules, so a new page, asset or worker is checked.
const PROBE_PAGES = ['/', '/probe.html', '/probe'];
const PROBE_FILES = [
  '/js/probe.js', '/css/probe.css', '/data/probe.json', '/img/probe.jpg', '/samples/probe.jpg',
  '/vendor/probe-1.0.0.js', '/models/probe-1.0.0.pb', '/probe.wasm', '/vendor/probe-1.0.0.wasm',
];
const NO_CACHE_EXT = /\.(html|js|mjs|css|json)$/;
const VERSIONED = /-\d+\.\d+\.\d+[.-]/;             // a version in the name, e.g. opencv-4.12.0.js, fsrcnn-x2-1.0.0.pb
const THIRD_PARTY = /(?:^|\s)(?:\*|[a-z][a-z0-9+.-]*:\/\/|https?:|wss?:)/i;

const lower = (s) => s.toLowerCase();
const unique = (xs) => [...new Set(xs)];
const isVersionedDir = (rel) => /^(vendor|models)\//.test(rel);
const mediaType = (v) => v.split(';')[0].trim().toLowerCase();
const sameSources = (actual, expected) =>
  Array.isArray(actual) && actual.length === expected.length && actual.every((s, i) => lower(s) === lower(expected[i]));

// Netlify's own parser. Throws with the parser's messages if netlify.toml is invalid.
export async function loadRules(configPath = CONFIG_PATH) {
  const { headers, errors } = await parseAllHeaders({ headersFiles: [], netlifyConfigPath: configPath, minimal: false });
  if (errors.length) throw new Error(errors.map((e) => e.message.split('\n')[0]).join('\n'));
  return headers;
}

// Every file under public/, relative with forward slashes, e.g. "js/main.js".
export async function publicFiles(dir = PUBLIC_DIR, base = '') {
  const out = [];
  for (const e of await fs.readdir(path.join(dir, base), { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await publicFiles(dir, rel)));
    else if (e.isFile()) out.push(rel);
  }
  return out.sort();
}

// The URL paths a public file is served at. Netlify pretty URLs: x.html also at /x; index.html also at its folder.
export function urlsFor(rel) {
  if (!rel.endsWith('.html')) return [`/${rel}`];
  const dir = path.posix.dirname(rel);               // '.' at the root
  if (path.posix.basename(rel) === 'index.html') {
    const folder = dir === '.' ? '' : `${dir}/`;
    return [`/${rel}`, `/${folder}`, ...(folder ? [`/${dir}`] : [])];
  }
  return [`/${rel}`, `/${rel.slice(0, -'.html'.length)}`];
}

// Same matching the local server and Netlify use: the parser's forRegExp for each rule's `for`.
export const rulesFor = (rules, urlPath) => rules.filter((r) => r.forRegExp.test(urlPath));

function ruleValue(rule, name) {
  const entry = Object.entries(rule.values).find(([k]) => lower(k) === lower(name));
  return entry === undefined ? undefined : String(entry[1]).trim();
}

// [{ value, rule }] for every rule that sets `name` on urlPath.
export function setters(rules, urlPath, name) {
  const out = [];
  for (const rule of rulesFor(rules, urlPath)) {
    const value = ruleValue(rule, name);
    if (value !== undefined) out.push({ value, rule });
  }
  return out;
}

// "default-src 'self'; script-src 'self'" -> Map(directive -> [sources])
export function parseCsp(value) {
  const d = new Map();
  for (const part of value.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name) d.set(lower(name), sources);
  }
  return d;
}

// Every check runs on every path it applies to; problems are collected, never thrown.
export function runConfigChecks({ rules, files }) {
  const urls = unique([...files.flatMap(urlsFor), ...PROBE_PAGES, ...PROBE_FILES]);
  const pages = unique([...files.filter((f) => f.endsWith('.html')).flatMap(urlsFor), ...PROBE_PAGES]);
  const noCache = unique([
    ...pages,
    ...files.filter((f) => NO_CACHE_EXT.test(f) && !isVersionedDir(f)).map((f) => `/${f}`),
    ...PROBE_FILES.filter((u) => NO_CACHE_EXT.test(u) && !isVersionedDir(u.slice(1))),
  ]);
  const results = [];
  const check = (name, scope, fn) => {
    const problems = [];
    fn(problems);
    results.push({ name, scope, problems });
  };

  check('no public/_headers (all headers live in netlify.toml)', 1, (p) => {
    if (files.includes('_headers')) p.push('public/_headers exists and would conflict with netlify.toml; move its rules into netlify.toml');
  });

  check('no path gets the same header from two rules', urls.length, (p) => {
    for (const u of urls) {
      const by = new Map();
      for (const r of rulesFor(rules, u)) for (const k of Object.keys(r.values)) {
        by.set(lower(k), [...(by.get(lower(k)) ?? []), `${r.for} (${k})`]);
      }
      for (const [k, list] of by) if (list.length > 1) p.push(`${u}: ${k} set by ${list.length} rules: ${list.join(', ')}`);
    }
  });

  check('page CSP: exactly one per page, no unsafe-eval/unsafe-inline, script-src and connect-src are self', pages.length, (p) => {
    for (const u of pages) {
      const csp = setters(rules, u, 'Content-Security-Policy');
      if (csp.length !== 1) { p.push(`${u}: expected 1 Content-Security-Policy, got ${csp.length}`); continue; }
      const v = csp[0].value;
      const d = parseCsp(v);
      if (/'unsafe-(eval|inline)'/i.test(v)) p.push(`${u}: page CSP allows 'unsafe-eval' or 'unsafe-inline'`);
      if (THIRD_PARTY.test(v)) p.push(`${u}: page CSP names a third-party origin or a wildcard`);
      if (!sameSources(d.get('script-src'), ["'self'"])) p.push(`${u}: script-src must be 'self' only`);
      if (!sameSources(d.get('connect-src'), ["'self'"])) p.push(`${u}: connect-src must be 'self' only`);
    }
  });

  check(`worker CSP: on ${WORKER} only, with 'unsafe-eval' and 'wasm-unsafe-eval' for opencv.js`, urls.length, (p) => {
    const w = setters(rules, WORKER, 'Content-Security-Policy');
    if (w.length !== 1) p.push(`${WORKER}: expected 1 Content-Security-Policy, got ${w.length}`);
    else {
      const d = parseCsp(w[0].value);
      const ss = (d.get('script-src') ?? []).map(lower);
      for (const need of ["'unsafe-eval'", "'wasm-unsafe-eval'"]) if (!ss.includes(need)) p.push(`${WORKER}: script-src lacks ${need}`);
      if (!sameSources(d.get('connect-src'), ["'self'"])) p.push(`${WORKER}: connect-src must be 'self' only`);
    }
    for (const u of urls) if (u !== WORKER) for (const { value } of setters(rules, u, 'Content-Security-Policy')) {
      if (/'unsafe-eval'/i.test(value)) p.push(`${u}: CSP allows 'unsafe-eval'; only ${WORKER} may`);
    }
  });

  const onEvery = (header, test, expect) => check(`${header} on every path (${expect})`, urls.length, (p) => {
    for (const u of urls) {
      const s = setters(rules, u, header);
      if (s.length === 0) p.push(`${u}: no ${header} (expected ${expect})`);
      else if (!s.every(({ value }) => test(value))) p.push(`${u}: ${header} is "${s.map((x) => x.value).join(', ')}" (expected ${expect})`);
    }
  });
  onEvery('X-Content-Type-Options', (v) => lower(v) === 'nosniff', 'nosniff');
  onEvery('Referrer-Policy', (v) => lower(v) === 'no-referrer', 'no-referrer');
  onEvery('Permissions-Policy', (v) => /(^|,)\s*camera=\(self\)/.test(v), 'camera=(self)');

  check('Content-Type application/wasm for *.wasm', urls.filter((u) => u.endsWith('.wasm')).length, (p) => {
    for (const u of urls.filter((x) => x.endsWith('.wasm'))) {
      const s = setters(rules, u, 'Content-Type');
      if (s.length !== 1 || mediaType(s[0].value) !== 'application/wasm') {
        p.push(`${u}: Content-Type must be application/wasm, got ${s.map((x) => x.value).join(', ') || 'nothing'}`);
      }
    }
  });

  check('immutable only on version-named files under /vendor/ and /models/', urls.length, (p) => {
    for (const r of rules) {
      const cc = ruleValue(r, 'Cache-Control') ?? '';
      if (/immutable/i.test(cc) && !['/vendor/*', '/models/*'].includes(r.for)) {
        p.push(`${r.for}: Cache-Control immutable, but only /vendor/* and /models/* may be immutable`);
      }
    }
    for (const u of urls) for (const { value } of setters(rules, u, 'Cache-Control')) {
      if (!/immutable/i.test(value)) continue;
      if (!isVersionedDir(u.slice(1))) p.push(`${u}: immutable outside /vendor/ and /models/`);
      else if (!VERSIONED.test(path.posix.basename(u))) p.push(`${u}: immutable but the file name has no version (e.g. opencv-4.12.0.js)`);
    }
  });

  check('Cache-Control exactly "no-cache" on HTML, JS, CSS and data', noCache.length, (p) => {
    for (const u of noCache) {
      const s = setters(rules, u, 'Cache-Control');
      if (s.length !== 1 || lower(s[0].value) !== 'no-cache') {
        p.push(`${u}: Cache-Control must be exactly "no-cache", got ${s.map((x) => x.value).join(', ') || 'nothing'}`);
      }
    }
  });

  return results;
}

// HEAD every given URL on a live origin and compare each header the rules set for that path.
export async function runLiveChecks({ rules, urls, origin, fetchFn = fetch, timeoutMs = 20000 }) {
  const problems = [];
  for (const u of urls) {
    const expected = new Map();
    for (const r of rulesFor(rules, u)) for (const [name, value] of Object.entries(r.values)) {
      expected.set(lower(name), { name, value: String(value).trim() });
    }
    let res;
    try {
      res = await fetchFn(new URL(u, origin), { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
    } catch (e) {
      problems.push(`${u}: request failed (${e.message})`);
      continue;
    }
    if (!res.ok) { problems.push(`${u}: HTTP ${res.status} (expected 200)`); continue; }
    for (const { name, value } of expected.values()) {
      const live = res.headers.get(name);
      if (live === null) problems.push(`${u}: ${name} missing (expected "${value}")`);
      else if (lower(name) === 'content-type' ? mediaType(live) !== mediaType(value) : live !== value) {
        problems.push(`${u}: ${name} is "${live}", expected "${value}"`);
      }
    }
  }
  return { problems, count: urls.length };
}

export async function main(argv = process.argv.slice(2)) {
  let origin = null;
  const i = argv.findIndex((a) => a === '--url' || a.startsWith('--url='));
  if (i !== -1) {
    const raw = argv[i].includes('=') ? argv[i].slice('--url='.length) : argv[i + 1];
    try {
      const u = new URL(raw);
      if (!/^https?:$/.test(u.protocol)) throw new Error('not http(s)');
      origin = u.origin;
    } catch {
      console.log('FAIL --url needs an http(s) origin, e.g. --url https://<your-site>.netlify.app');
      return 1;
    }
  }

  let rules;
  let files;
  try {
    rules = await loadRules();
    files = await publicFiles();
  } catch (e) {
    console.log(`FAIL cannot load netlify.toml or public/: ${e.message}`);
    return 1;
  }

  const results = runConfigChecks({ rules, files });
  if (origin) {
    const urls = unique(files.flatMap(urlsFor));
    const live = await runLiveChecks({ rules, urls, origin });
    results.push({ name: `live headers at ${origin} match netlify.toml`, scope: live.count, problems: live.problems });
  }

  for (const r of results) {
    if (r.problems.length === 0) console.log(`PASS ${r.name} (${r.scope})`);
    else {
      console.log(`FAIL ${r.name}`);
      for (const problem of r.problems) console.log(`     ${problem}`);
    }
  }
  const failed = results.filter((r) => r.problems.length > 0).length;
  console.log(failed ? `check-headers: ${failed} of ${results.length} checks failed` : `check-headers: all ${results.length} checks passed`);
  return failed ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => { process.exitCode = code; }, (e) => { console.log(`FAIL ${e.stack ?? e}`); process.exitCode = 1; });
}

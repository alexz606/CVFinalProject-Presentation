// netlify.toml checks with Netlify's own parser (owner: netlify-deploy-engineer; reviewed by privacy-security-reviewer).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadNetlifyHeaders, startServer } from '../../scripts/serve.mjs';
import { loadRules, publicFiles, urlsFor, runConfigChecks, rulesFor } from '../../scripts/check-headers.mjs';

const rules = await loadNetlifyHeaders();
const valuesFor = (p) => rules.filter((r) => r.forRegExp.test(p));
const header = (p, name) => valuesFor(p).map((r) => Object.entries(r.values).find(([k]) => k.toLowerCase() === name.toLowerCase())?.[1]).filter(Boolean);
const toml = fs.readFileSync('netlify.toml', 'utf8');
const PAGE_CSP_RULES = ['/', '/:page'];

test('publish folder is public, no build command, no functions', () => {
  assert.match(toml, /\[build\][^[]*publish\s*=\s*"public"/);
  const code = toml.replace(/#.*$/gm, '');
  assert.doesNotMatch(code, /command\s*=|functions/i);
});

test('all headers live in netlify.toml: there is no public/_headers file to conflict with it', () => {
  assert.equal(fs.existsSync('public/_headers'), false);
});

test('no path gets the same header from two rules', () => {
  for (const p of ['/', '/index.html', '/how-it-works.html', '/resources.html', '/js/cv-worker.js', '/js/main.js', '/vendor/opencv-4.12.0.js', '/models/fsrcnn-x2-1.0.0.pb', '/x.wasm', '/samples/sample-street.jpg']) {
    const seen = new Map();
    for (const r of valuesFor(p)) for (const k of Object.keys(r.values)) {
      assert.ok(!seen.has(k.toLowerCase()), `${p}: ${k} set by ${seen.get(k.toLowerCase())} and ${r.for}`);
      seen.set(k.toLowerCase(), r.for);
    }
  }
});

test('every public HTML page, its pretty URL and / get exactly one page CSP', async () => {
  const html = (await publicFiles()).filter((f) => f.endsWith('.html'));
  assert.ok(html.length >= 3, 'expected the public HTML pages to be found');
  for (const f of html) for (const u of urlsFor(f)) {
    const c = header(u, 'Content-Security-Policy');
    assert.equal(c.length, 1, `${u} (from public/${f}) has ${c.length} page CSP rules; add a rule or fix the path in netlify.toml`);
    assert.doesNotMatch(c[0], /unsafe-eval|unsafe-inline|https?:|\*/, u);
  }
  assert.equal(header('/', 'Content-Security-Policy').length, 1);
});

test('the page CSP lives in exactly two netlify.toml rules, with identical text', () => {
  const pageRules = rules.filter((r) => r.values['Content-Security-Policy'] && !r.values['Content-Security-Policy'].includes("'unsafe-eval'"));
  assert.deepEqual(pageRules.map((r) => r.for).sort(), [...PAGE_CSP_RULES].sort());
  assert.equal(new Set(pageRules.map((r) => r.values['Content-Security-Policy'])).size, 1, 'the two page CSP strings differ');
});

test('pages get one strict CSP: no eval, no inline, nothing third-party', () => {
  for (const p of ['/', '/index.html', '/how-it-works', '/how-it-works.html', '/resources', '/resources.html']) {
    const c = header(p, 'Content-Security-Policy');
    assert.equal(c.length, 1, p);
    assert.doesNotMatch(c[0], /unsafe-eval|unsafe-inline|https?:|\*/, p);
    assert.match(c[0], /default-src 'self'/); assert.match(c[0], /connect-src 'self'/); assert.match(c[0], /frame-ancestors 'none'/);
    assert.deepEqual(header(p, 'Cache-Control'), ['no-cache']);
  }
});

test("the worker gets exactly one CSP, with the 'unsafe-eval' opencv.js needs and connect-src 'self'", () => {
  const c = header('/js/cv-worker.js', 'Content-Security-Policy');
  assert.equal(c.length, 1);
  assert.match(c[0], /script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'/);
  assert.match(c[0], /connect-src 'self'/);
  assert.match(c[0], /default-src 'none'/);
});

test('immutable only for version-named files; our own code revalidates', () => {
  for (const r of rules) {
    const cc = r.values['Cache-Control'] ?? '';
    if (/immutable/.test(cc)) assert.ok(['/vendor/*', '/models/*'].includes(r.for), r.for);
  }
  for (const dir of ['public/vendor', 'public/models']) for (const f of fs.readdirSync(dir))
    assert.match(f, /-\d+\.\d+\.\d+(\.LICENSE)?\.\w+$/, `${dir}/${f} must carry a version in its name`);
  assert.deepEqual(header('/vendor/opencv-4.12.0.js', 'Cache-Control'), ['public, max-age=31536000, immutable']);
  assert.deepEqual(header('/js/main.js', 'Cache-Control'), ['no-cache']);
  assert.deepEqual(header('/data/evaluation.json', 'Cache-Control'), ['no-cache']);
});

test('.wasm is served as application/wasm', () => {
  assert.deepEqual(header('/vendor/opencv-4.13.0.wasm', 'Content-Type'), ['application/wasm']);
});

test('security baseline on every path: nosniff, no referrer, camera only for self', () => {
  for (const p of ['/', '/js/cv-worker.js', '/vendor/opencv-4.12.0.js', '/samples/sample-street.jpg']) {
    assert.deepEqual(header(p, 'X-Content-Type-Options'), ['nosniff'], p);
    assert.deepEqual(header(p, 'Referrer-Policy'), ['no-referrer'], p);
    assert.match(header(p, 'Permissions-Policy')[0], /camera=\(self\)/);
  }
});

test('the scripts/check-headers.mjs rules all pass on this netlify.toml and public/', async () => {
  const results = runConfigChecks({ rules: await loadRules(), files: await publicFiles() });
  assert.ok(results.length >= 10, 'checks missing');
  for (const r of results) assert.deepEqual(r.problems, [], r.name);
});

test('the local server (scripts/serve.mjs) sends exactly one page CSP and the worker CSP over HTTP', async () => {
  const s = await startServer({ port: 0 });
  try {
    const expectCsp = (p, value) => {
      return fetch(s.url + p, { method: 'HEAD' }).then((res) => {
        assert.equal(res.status, 200, p);
        assert.equal(res.headers.get('content-security-policy'), value, `${p}: CSP missing or duplicated`);
      });
    };
    const pageCsp = rules.find((r) => r.for === '/').values['Content-Security-Policy'];
    for (const p of ['/', '/index.html', '/how-it-works', '/how-it-works.html', '/resources', '/resources.html']) await expectCsp(p, pageCsp);
    await expectCsp('/js/cv-worker.js', rules.find((r) => r.for === '/js/cv-worker.js').values['Content-Security-Policy']);
  } finally {
    await s.close();
  }
});

test('the checker fails on a broken config: CSP on /* (overlaps the worker), duplicate page CSP, eval on a page', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hdr-'));
  const bad = path.join(dir, 'netlify.toml');
  fs.writeFileSync(bad, `[build]\n  publish = "public"\n[[headers]]\n  for = "/*"\n  [headers.values]\n    Content-Security-Policy = "default-src 'self'; script-src 'self' 'unsafe-eval'"\n[[headers]]\n  for = "/"\n  [headers.values]\n    Content-Security-Policy = "default-src 'self'"\n[[headers]]\n  for = "/js/cv-worker.js"\n  [headers.values]\n    Content-Security-Policy = "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'"\n`);
  const badRules = await loadRules(bad);
  const problems = runConfigChecks({ rules: badRules, files: await publicFiles() }).flatMap((r) => r.problems).join('\n');
  fs.rmSync(dir, { recursive: true, force: true });
  assert.match(problems, /^\/js\/cv-worker\.js: content-security-policy set by 2 rules/im);
  assert.match(problems, /^\/: content-security-policy set by 2 rules/im);
  assert.match(problems, /^\/how-it-works: page CSP allows 'unsafe-eval'/im);
  assert.match(problems, /^\/vendor\/probe-1\.0\.0\.js: CSP allows 'unsafe-eval'; only \/js\/cv-worker\.js may/im);
  assert.ok(rulesFor(badRules, '/js/cv-worker.js').length >= 2);
});

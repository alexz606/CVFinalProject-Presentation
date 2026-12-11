// netlify.toml checks with Netlify's own parser (owner: netlify-deploy-engineer; reviewed by privacy-security-reviewer).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadNetlifyHeaders } from '../../scripts/serve.mjs';

const rules = await loadNetlifyHeaders();
const valuesFor = (p) => rules.filter((r) => r.forRegExp.test(p));
const header = (p, name) => valuesFor(p).map((r) => Object.entries(r.values).find(([k]) => k.toLowerCase() === name.toLowerCase())?.[1]).filter(Boolean);
const toml = fs.readFileSync('netlify.toml', 'utf8');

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

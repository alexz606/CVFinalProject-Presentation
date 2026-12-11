// Egress, secrets and licence audit of everything deployed (owner: privacy-security-reviewer).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk('public').filter((f) => !f.startsWith('public/vendor/') && /\.(html|js|css|json|svg)$/.test(f));

test('no code loads or sends anything to another origin', () => {
  for (const f of files.filter((x) => /\.(js|css|svg)$/.test(x))) {
    const s = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /https?:\/\/(?!www\.w3\.org\/2000\/svg)/, `${f} contains an absolute URL`);
    assert.doesNotMatch(s, /XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts\(\s*['"]https?:/, f);
    for (const m of s.matchAll(/fetch\(\s*([^)]*)\)/g)) assert.match(m[1], /^(['"`]\/|b\.dataset\.src|MODEL_URL)/, `${f}: fetch(${m[1]}) must be same-origin`);
  }
});

test('HTML: external URLs only as plain <a href> links, never as scripts, styles, images or fonts', () => {
  for (const f of files.filter((x) => x.endsWith('.html'))) {
    const s = fs.readFileSync(f, 'utf8');
    for (const m of s.matchAll(/(src|href|action|srcset|data)\s*=\s*"(https?:[^"]*)"/g)) {
      const before = s.slice(Math.max(0, m.index - 300), m.index);
      assert.equal(m[1], 'href', `${f}: ${m[1]}="${m[2]}"`);
      assert.match(before, /<a\s[^<]*$/, `${f}: ${m[2]} must be an <a> link`);
    }
    assert.doesNotMatch(s, /<script(?![^>]*\ssrc="\/)/, `${f}: inline or external script`);
    assert.doesNotMatch(s, /<style|\sstyle="/, `${f}: inline style (page CSP blocks it)`);
  }
});

test('no secrets or API keys in the repository files we ship or run', () => {
  for (const f of [...walk('public').filter((x) => !x.startsWith('public/vendor/') && !/\.(jpg|png|pb|webp)$/.test(x)), ...walk('scripts'), 'netlify.toml', 'package.json']) {
    const s = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /(api[_-]?key|secret|token|password)\s*[:=]\s*['"][^'"]{8,}/i, f);
    assert.doesNotMatch(s, /AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|sk-[A-Za-z0-9]{20,}/, f);
  }
});

test('every shipped third-party file has its licence and a notice', () => {
  const notices = fs.readFileSync('public/THIRD_PARTY_NOTICES.txt', 'utf8');
  assert.match(fs.readFileSync('public/vendor/opencv-4.12.0.LICENSE.txt', 'utf8'), /Apache License\s+Version 2\.0/);
  assert.match(fs.readFileSync('public/models/fsrcnn-x2-1.0.0.LICENSE.txt', 'utf8'), /Apache License\s+Version 2\.0/);
  assert.match(notices, /OpenCV 4\.12\.0/); assert.match(notices, /FSRCNN/); assert.match(notices, /MODIFIED/);
  assert.match(notices, /TERMS AND CONDITIONS/);
  assert.ok(fs.existsSync('THIRD_PARTY_NOTICES.md'));
});

test('the worker is the only place cv is used, and nobody writes a bare `await cv`', () => {
  for (const f of ['public/js/main.js', 'public/js/engine.js', 'public/js/storage.js', 'public/js/how-it-works.js'])
    assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /\bcv\./, `${f} must not call cv.*`);
  for (const f of walk('public/js')) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /await\s+cv\b/, f);
});

test('camera is opened only from a click handler and its tracks are stopped', () => {
  const s = fs.readFileSync('public/js/main.js', 'utf8');
  assert.match(s, /\$\('camera-open'\)\.addEventListener\('click', async \(\) => \{[\s\S]*?getUserMedia/);
  assert.match(s, /getTracks\(\)\.forEach\(\(t\) => t\.stop\(\)\)/);
});

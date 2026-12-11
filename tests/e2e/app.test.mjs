// Real-browser end-to-end tests (owner: qa-test-engineer). Headless Chromium via the Playwright LIBRARY,
// against public/ served with the netlify.toml headers (scripts/serve.mjs).
// Run: node --test --test-concurrency=1 "tests/e2e/*.test.mjs"
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startServer } from '../../scripts/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(import.meta.dirname, '../..');
const SAMPLE = path.join(ROOT, 'public/samples/sample-portrait.jpg');
const SHOTS = path.join(ROOT, 'docs/screenshots');

let srv, browser, dbVersionOverride = null;
before(async () => {
  // transform simulates a NEW DEPLOY that bumps the database version, for the blocked-upgrade tests.
  srv = await startServer({
    transform: (p, body) => (p === '/js/storage.js' && dbVersionOverride)
      ? Buffer.from(body.toString().replace('export const DB_VERSION = 1;', `export const DB_VERSION = ${dbVersionOverride};`)) : body,
  });
  browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  fs.mkdirSync(SHOTS, { recursive: true });
});
after(async () => { await browser?.close(); await srv?.close(); });

function watch(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}
async function openApp(context) {
  const page = await context.newPage();
  const errors = watch(page);
  await page.goto(srv.url + '/');
  await page.waitForFunction(() => document.body.dataset.engine === 'ready', null, { timeout: 90_000 });
  return { page, errors };
}
async function restoreSample(page, file = SAMPLE) {
  await page.setInputFiles('#file-input', file);
  await page.click('#restore');
  await page.waitForFunction(() => document.body.dataset.view === 'done', null, { timeout: 120_000 });
  await page.waitForFunction(() => document.querySelectorAll('#library-grid li').length > 0 && document.getElementById('toast').textContent === 'Saved to Library');
}
const libraryCount = (page) => page.locator('#library-grid li').count();

test('headers: strict page CSP, separate worker CSP, immutable versioned engine', async () => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const res = await page.goto(srv.url + '/');
  const h = res.headers();
  assert.doesNotMatch(h['content-security-policy'], /unsafe-eval/);
  assert.equal(h['x-content-type-options'], 'nosniff');
  const w = await page.request.get(srv.url + '/js/cv-worker.js');
  assert.match(w.headers()['content-security-policy'], /'unsafe-eval'/);
  const v = await page.request.head(srv.url + '/vendor/opencv-4.12.0.js');
  assert.match(v.headers()['cache-control'], /immutable/);
  assert.match(v.headers()['content-type'], /javascript/);
  await ctx.close();
});

test('upload -> restore (FSRCNN) -> saved -> reload -> still in the library; no console errors', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const { page, errors } = await openApp(ctx);
  assert.match(await page.textContent('#engine-text'), /Ready · OpenCV 4\.12\.0 · FSRCNN super resolution loaded/);
  assert.equal(await libraryCount(page), 0);
  await restoreSample(page);
  assert.match(await page.textContent('#info-enlarge'), /super resolution \(FSRCNN/);
  assert.match(await page.textContent('#info-size'), /960 × 1200 px/);           // 480x600 sample, enlarged 2x
  assert.equal(await libraryCount(page), 1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(SHOTS, 'main-after-restore.png') });

  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('#library-grid li').length === 1);
  assert.match(await page.textContent('#library-grid li .tile-name'), /sample-portrait\.jpg/);
  await page.click('#library-grid li .tile-open');
  await page.waitForFunction(() => document.body.dataset.view === 'done' && document.getElementById('img-after').naturalWidth === 960);
  // IndexedDB holds the original and the restored image as Blobs, with name and date
  const stored = await page.evaluate(async () => {
    const s = await import('/js/storage.js'); const db = await s.openDB();
    const [scan] = await s.listScans(db); const o = await s.getImage(db, scan.id, 'original'), r = await s.getImage(db, scan.id, 'restored');
    db.close();
    return { name: scan.name, created: typeof scan.createdAt, o: o instanceof Blob && o.size, r: r instanceof Blob && r.type };
  });
  assert.equal(stored.name, 'sample-portrait.jpg'); assert.equal(stored.created, 'number');
  assert.ok(stored.o > 1000); assert.equal(stored.r, 'image/png');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the page stays responsive while the worker restores (no long main-thread stalls)', { timeout: 240_000 }, async (t) => {
  const ctx = await browser.newContext();
  const { page } = await openApp(ctx);
  await page.setInputFiles('#file-input', path.join(ROOT, 'test_set/PHoto 8.jpg'));      // 1024 px: a heavier job
  await page.evaluate(() => {
    window.__gaps = []; let last = performance.now();
    window.__tick = setInterval(() => { const t = performance.now(); window.__gaps.push(t - last); last = t; }, 20);
  });
  await page.click('#restore');
  await page.waitForFunction(() => document.body.dataset.view === 'working');
  const clickedWhileBusy = await page.evaluate(() => { let n = 0; const b = document.getElementById('compare-range'); b.addEventListener('input', () => n++); b.disabled = false; b.dispatchEvent(new Event('input')); b.disabled = true; return n; });
  await page.waitForFunction(() => document.body.dataset.view === 'done', null, { timeout: 180_000 });
  const { max, n } = await page.evaluate(() => { clearInterval(window.__tick); return { max: Math.max(...window.__gaps), n: window.__gaps.length }; });
  t.diagnostic(`main-thread timer: ${n} ticks during the job, longest gap ${max.toFixed(0)} ms`);
  assert.equal(clickedWhileBusy, 1, 'UI events are handled during the job');
  assert.ok(n > 20, `timer ran ${n} times during the job`);
  assert.ok(max < 400, `longest main-thread gap during restore was ${max.toFixed(0)} ms`);
  await ctx.close();
});

test('Cancel stops the worker and the engine comes back ready', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const { page } = await openApp(ctx);
  await page.setInputFiles('#file-input', path.join(ROOT, 'test_set/Photo 11.jpg'));
  await page.click('#restore');
  await page.waitForFunction(() => document.body.dataset.view === 'working');
  await page.click('#cancel');
  await page.waitForFunction(() => document.body.dataset.view === 'ready');
  assert.equal(await page.textContent('#toast'), 'Restore cancelled.');
  await page.waitForFunction(() => document.body.dataset.engine === 'ready', null, { timeout: 90_000 });
  assert.equal(await libraryCount(page), 0, 'a cancelled restore is not saved');
  await ctx.close();
});

test('camera: Take photo -> Capture (fake camera) loads the frame', { timeout: 120_000 }, async () => {
  const ctx = await browser.newContext({ permissions: ['camera'] });
  const { page, errors } = await openApp(ctx);
  await page.click('#camera-open');
  await page.waitForFunction(() => document.getElementById('camera-video').videoWidth > 0);
  await page.click('#camera-capture');
  await page.waitForFunction(() => document.body.dataset.view === 'ready');
  assert.match(await page.textContent('#photo-name'), /^Camera /);
  assert.equal(await page.evaluate(() => document.getElementById('camera-video').srcObject), null, 'tracks stopped');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Reset app data deletes the library and reloads', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const { page } = await openApp(ctx);
  await restoreSample(page);
  assert.equal(await libraryCount(page), 1);
  await page.click('#reset');
  await Promise.all([page.waitForEvent('load'), page.click('#reset-confirm')]);
  await page.waitForFunction(() => document.getElementById('library-empty').hidden === false);
  assert.equal(await libraryCount(page), 0);
  await ctx.close();
});

test('Reset blocked by another open connection: banner asks to close it, then finishes', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const { page } = await openApp(ctx);
  await restoreSample(page);
  const other = await ctx.newPage();                       // an old tab that ignores versionchange
  await other.goto(srv.url + '/resources.html');
  await other.evaluate(() => new Promise((r) => { const q = indexedDB.open('old-photo-restorer'); q.onsuccess = () => { window.__db = q.result; r(); }; }));
  await page.click('#reset');
  await page.click('#reset-confirm');
  await page.waitForFunction(() => /Close the other tabs/.test(document.getElementById('banner-text').textContent));
  assert.equal(await page.isVisible('#banner'), true);
  await Promise.all([page.waitForEvent('load', { timeout: 30_000 }), other.close()]);
  await page.waitForFunction(() => document.getElementById('library-empty').hidden === false);
  assert.equal(await libraryCount(page), 0);
  await ctx.close();
});

test('blocked upgrade across two pages: the new version shows a banner until the old tab closes', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const { page: oldApp } = await openApp(ctx);
  await restoreSample(oldApp);
  const stuck = await ctx.newPage();                       // a tab holding v1 without an onversionchange handler
  await stuck.goto(srv.url + '/resources.html');
  await stuck.evaluate(() => new Promise((r) => { const q = indexedDB.open('old-photo-restorer', 1); q.onsuccess = () => { window.__db = q.result; r(); }; }));
  dbVersionOverride = 2;                                    // "deploy" a new version with DB_VERSION = 2
  try {
    const newApp = await ctx.newPage();
    await newApp.goto(srv.url + '/');
    await newApp.waitForFunction(() => /finish updating/.test(document.getElementById('banner-text').textContent) && !document.getElementById('banner').hidden);
    // our own old tab closed its connection and tells the user to reload
    await oldApp.waitForFunction(() => /updated or reset in another tab/.test(document.getElementById('banner-text').textContent));
    assert.equal(await oldApp.isVisible('#banner-action'), true);
    await stuck.close();                                    // the upgrade can now run
    await newApp.waitForFunction(() => document.getElementById('banner').hidden && document.querySelectorAll('#library-grid li').length === 1);
    const v = await newApp.evaluate(() => new Promise((r) => { const q = indexedDB.open('old-photo-restorer'); q.onsuccess = () => { r(q.result.version); q.result.close(); }; }));
    assert.equal(v, 2);
  } finally { dbVersionOverride = null; }
  await ctx.close();
});

test('How it works shows the confusion table from evaluation.json; Resources lists the links', { timeout: 60_000 }, async () => {
  const ev = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/evaluation.json'), 'utf8'));
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = watch(page);
  await page.goto(srv.url + '/how-it-works.html');
  await page.waitForFunction(() => document.body.dataset.evaluation === 'loaded');
  for (const k of ['tp', 'fp', 'fn', 'tn']) assert.equal(await page.textContent(`#c-${k}`), String(ev.confusion[k.toUpperCase()]));
  assert.equal(await page.locator('#eval-rows tbody tr').count(), 20);
  for (const img of await page.locator('.triptych img').all()) assert.ok(await img.evaluate((i) => i.complete || new Promise((r) => { i.onload = r; })) !== false);
  await page.screenshot({ path: path.join(SHOTS, 'how-it-works.png'), fullPage: true });

  await page.goto(srv.url + '/resources.html');
  const hrefs = await page.$$eval('main a', (as) => as.map((a) => a.href));
  for (const must of ['https://github.com/alexz606/CVFinalProject-Presentation', '/docs/README.md', '/knowledge/README.md', 'docs.opencv.org', 'webassembly.org',
    'IndexedDB_API', 'Web_Workers_API', 'developer.chrome.com/docs/devtools', 'docs.netlify.com', 'human-interface-guidelines'])
    assert.ok(hrefs.some((h) => h.includes(must)), `Resources must link ${must}`);
  await page.goto(srv.url + '/');
  for (const label of ['How it works', 'Resources']) assert.equal(await page.locator('nav[aria-label="Main"] a', { hasText: label }).count(), 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('nothing is requested from another origin while using the app', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const origins = new Set();
  ctx.on('request', (r) => origins.add(new URL(r.url()).origin));
  const { page } = await openApp(ctx);
  await restoreSample(page);
  for (const p of ['/how-it-works.html', '/resources.html']) await page.goto(srv.url + p);
  assert.deepEqual([...origins].filter((o) => o !== srv.url && !o.startsWith('blob:') && o !== 'null'), []);
  await ctx.close();
});

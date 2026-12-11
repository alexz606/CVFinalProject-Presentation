// Shared helpers for the real-browser tests (owner: qa-test-engineer). Headless Chromium via the Playwright LIBRARY
// (never `playwright install`), against public/ served with the netlify.toml headers (scripts/serve.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startServer } from '../../scripts/serve.mjs';

const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');
export const ROOT = path.resolve(import.meta.dirname, '../..');
export const SAMPLE = path.join(ROOT, 'public/samples/sample-portrait.jpg');
export const SAMPLE_PNG = path.join(ROOT, 'tests/fixtures/sample-portrait-clean.png');
export const SHOTS = path.join(ROOT, 'docs/screenshots');
export const DB = 'old-photo-restorer';

export async function startApp({ port, transform } = {}) {   // pass a port from 8210-8219
  const srv = await startServer({ port, transform });
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  return { srv, browser, async close() { await browser?.close(); await srv?.close(); } };
}

/** Collect uncaught page errors and console errors. */
export function watch(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

export async function openApp(ctx, srv, { waitReady = true } = {}) {
  const page = await ctx.newPage();
  const errors = watch(page);
  await page.goto(srv.url + '/');
  if (waitReady) await page.waitForFunction(() => document.body.dataset.engine === 'ready', null, { timeout: 90_000 });
  return { page, errors };
}

export async function restoreSample(page, file = SAMPLE) {
  await page.setInputFiles('#file-input', file);
  await page.click('#restore');
  await page.waitForFunction(() => document.body.dataset.view === 'done', null, { timeout: 120_000 });
  await page.waitForFunction(() => document.querySelectorAll('#library-grid li').length > 0 && /^Saved to Library/.test(document.getElementById('toast').textContent));
}

export const libraryCount = (page) => page.locator('#library-grid li').count();

/** Record counts read straight from IndexedDB with the raw API (independent of storage.js). null = no database yet. */
export const idbCounts = (page) => page.evaluate((name) => new Promise((resolve, reject) => {
  const q = indexedDB.open(name);
  q.onerror = () => reject(q.error);
  q.onsuccess = () => {
    const db = q.result;
    if (!db.objectStoreNames.contains('scans')) { db.close(); resolve(null); return; }
    const tx = db.transaction(['scans', 'images']);
    const a = tx.objectStore('scans').count(), b = tx.objectStore('images').count();
    tx.oncomplete = () => { db.close(); resolve({ scans: a.result, images: b.result }); };
  };
}), DB);

/** Save one small scan through the app's own storage.js (fast: no restore). Returns its id. */
export const seedScan = (page, name = 'seed.png') => page.evaluate(async (name) => {
  const s = await import('/js/storage.js');
  const db = await s.openDB();
  const c = new OffscreenCanvas(40, 30); const g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, 40, 30);
  const png = await c.convertToBlob({ type: 'image/png' }), jpg = await c.convertToBlob({ type: 'image/jpeg' });
  const id = crypto.randomUUID();
  await s.saveScan(db, { id, name, createdAt: Date.now(), params: {}, width: 40, height: 30, damaged: false, enlargeMethod: 'none', thumb: jpg }, { original: png, restored: png });
  db.close();
  return id;
}, name);

/** A tab that opens the database with the raw API and ignores versionchange: it blocks upgrades and deletes. */
export async function holdRawConnection(ctx, srv, version) {
  const other = await ctx.newPage();
  await other.goto(srv.url + '/resources.html');
  await other.evaluate(([name, v]) => new Promise((r, j) => {
    const q = v ? indexedDB.open(name, v) : indexedDB.open(name);
    q.onsuccess = () => { window.__db = q.result; r(); }; q.onerror = () => j(q.error);
  }), [DB, version]);
  return other;
}

export const activeId = (page) => page.evaluate(() => document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName);
export const bannerText = (page) => page.evaluate(() => (document.getElementById('banner').hidden ? '' : document.getElementById('banner-text').textContent));
export function ensureShots() { fs.mkdirSync(SHOTS, { recursive: true }); }

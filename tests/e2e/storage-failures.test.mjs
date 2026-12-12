// Storage failure modes in a real browser (owner: qa-test-engineer): atomic save, two real app tabs, cancelled reset,
// VersionError, QuotaExceededError, a real migration. Contract: docs/contracts/storage-api.md, docs/ux-flow.md (data states).
// Server on port 8211. Each failure is caused for real where Chromium allows it, or with a stub that raises the real DOMException.
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { startApp, SAMPLE, DB, openApp, restoreSample, libraryCount, idbCounts, seedScan, holdRawConnection, activeId, bannerText } from '../helpers/e2e.mjs';

const MIGRATION = `case 1: {
          // test migration: a new index and a data change
          const scans = req.transaction.objectStore('scans');
          scans.createIndex('name', 'name');
          scans.openCursor().onsuccess = (ev) => { const c = ev.target.result; if (c) { c.update({ ...c.value, nameLower: c.value.name.toLowerCase() }); c.continue(); } };
        }`;
let app, srv, browser, deploy = null;      // deploy: null (shipped code) | 'bump' (DB_VERSION 2, no case) | 'migrate' (DB_VERSION 2 + a real case 1)
before(async () => {
  app = await startApp({
    port: 8211,
    transform: (p, body) => {
      if (p !== '/js/storage.js' || !deploy) return body;
      let src = body.toString();
      src = src.replace('export const DB_VERSION = 1;', 'export const DB_VERSION = 2;');
      if (deploy === 'migrate') {
        if (!src.includes('// future: case 1: ...')) throw new Error('storage.js no longer has the "future: case 1" marker; update this test');
        src = src.replace('// future: case 1: ...', MIGRATION);
      }
      return Buffer.from(src);
    },
  });
  ({ srv, browser } = app);
});
after(() => app?.close());

/** Install a stub in the page; returns nothing. kind: 'conflict' | 'quota'. Restored by reloading the page. */
const installStub = (page, kind) => page.evaluate((kind) => {
  if (kind === 'conflict') {
    // The write of the restored image fails ASYNCHRONOUSLY (a ConstraintError on a duplicate key, as in Archie's reference test).
    // A real save must abort the whole transaction, so neither the scan nor the original may remain.
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (v, k) {
      if (this.name === 'images' && typeof v?.id === 'string' && v.id.endsWith(':restored')) return this.add({ ...v, id: v.id.replace(':restored', ':original') });
      return put.call(this, v, k);
    };
  } else if (kind === 'quota') {
    // Stub variant (kept next to the real CDP quota test below): make the save transaction abort, with the real DOMException a
    // full disk produces as tx.error.
    // A real full disk fails at COMMIT, after every request succeeded: no request errors, only tx.onabort with tx.error = QuotaExceededError.
    // So abort from inside the last write's success handler (an abort while requests are pending would give them AbortErrors first).
    const orig = IDBDatabase.prototype.transaction, put = IDBObjectStore.prototype.put;
    IDBDatabase.prototype.transaction = function (stores, mode, opts) {
      const tx = orig.call(this, stores, mode, opts);
      if (mode === 'readwrite' && opts?.durability === 'strict') {
        const err = new DOMException('The quota has been exceeded.', 'QuotaExceededError');
        Object.defineProperty(tx, 'error', { get: () => err });
        tx.__quota = true;
      }
      return tx;
    };
    IDBObjectStore.prototype.put = function (v, k) {
      const req = put.call(this, v, k);
      if (this.transaction.__quota && typeof v?.id === 'string' && v.id.endsWith(':restored')) req.addEventListener('success', () => this.transaction.abort());
      return req;
    };
  }
}, kind);

/** Click Download for real and check the file that arrives (the page CSP blocks fetch() of blob: URLs, a real download does not). */
async function assertDownloads(page) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#download')]);
  assert.equal(dl.suggestedFilename(), 'sample-portrait-restored.png');
  const bytes = fs.readFileSync(await dl.path());
  assert.ok(bytes.length > 10_000, `downloaded ${bytes.length} bytes`);
  assert.equal(bytes.subarray(1, 4).toString(), 'PNG', 'the downloaded file is a PNG');
}

const directSave = (page, restored = 'blob') => page.evaluate(async (restored) => {
  const s = await import('/js/storage.js'); const db = await s.openDB();
  const png = new Blob([new Uint8Array(500).fill(7)], { type: 'image/png' });
  let err = null;
  try { await s.saveScan(db, { id: 'scan-x', name: 'x.png', createdAt: 1, params: {}, width: 1, height: 1, damaged: false, enlargeMethod: 'none', thumb: png },
    { original: png, restored: restored === 'blob' ? png : () => 'not cloneable' }); } catch (e) { err = { name: e.name, isDOMException: e instanceof DOMException }; }
  db.close();
  return err;
}, restored);

test('control: a normal saveScan stores the scan and BOTH images (so the zero-counts below are not vacuous)', async () => {
  const ctx = await browser.newContext(); const page = await ctx.newPage(); await page.goto(srv.url + '/resources.html');
  assert.equal(await directSave(page), null);
  assert.deepEqual(await idbCounts(page), { scans: 1, images: 2 });
  await ctx.close();
});

test('atomic save: when the second image write fails asynchronously, NOTHING is saved (not the scan, not the original)', async () => {
  const ctx = await browser.newContext(); const page = await ctx.newPage(); await page.goto(srv.url + '/resources.html');
  await page.evaluate(() => import('/js/storage.js').then((s) => s.openDB()).then((db) => db.close()));   // create the empty database first
  await installStub(page, 'conflict');
  const err = await directSave(page);
  assert.equal(err?.name, 'ConstraintError', 'the save rejects with the failed request\'s error');
  assert.deepEqual(await idbCounts(page), { scans: 0, images: 0 }, 'a split save (one transaction per write) would leave the scan and the original behind');
  await ctx.close();
});

// BUG for indexeddb-expert (Archie): saveScan queues put(scan) and put(original) and only then put(restored). If that last put throws
// SYNCHRONOUSLY (DataCloneError for a non-cloneable value) the exception leaves the transaction active; the earlier puts commit.
// Measured on the shipped code: scans 1, images 1 remain. Fix: wrap the puts in try/catch and call tx.abort() before rethrowing.
test('atomic save: a synchronous failure of the second write (non-cloneable restored) also saves nothing', async () => {
  const ctx = await browser.newContext(); const page = await ctx.newPage(); await page.goto(srv.url + '/resources.html');
  const err = await directSave(page, 'function');
  assert.equal(err?.name, 'DataCloneError');
  assert.deepEqual(await idbCounts(page), { scans: 0, images: 0 });
  await ctx.close();
});

test('atomic save through the real app: a failing second write shows a plain error, saves nothing, and the result stays downloadable', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const { page, errors } = await openApp(ctx, srv);
  await installStub(page, 'conflict');
  await page.setInputFiles('#file-input', SAMPLE);
  await page.click('#restore');
  await page.waitForFunction(() => document.body.dataset.view === 'done', null, { timeout: 120_000 });
  await page.waitForFunction(() => !document.getElementById('error').hidden);
  assert.match(await page.textContent('#error'), /^Saving didn't work\. Please try again, or reload this tab\.$/);
  assert.equal(await libraryCount(page), 0);
  assert.deepEqual(await idbCounts(page), { scans: 0, images: 0 });
  assert.equal(await page.evaluate(() => /^Saved to Library/.test(document.getElementById('toast').textContent) && !document.getElementById('toast').hidden), false, 'no "Saved" toast for a failed save');
  assert.equal(await activeId(page), 'download');
  await assertDownloads(page);
  assert.deepEqual(errors.filter((e) => !/ConstraintError|Constraint/.test(e)), []);
  await ctx.close();
});

test('QuotaExceededError on save (stubbed abort): "Not enough storage" text, nothing stored, the restored photo stays downloadable', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const { page, errors } = await openApp(ctx, srv);
  await installStub(page, 'quota');
  await page.setInputFiles('#file-input', SAMPLE);
  await page.click('#restore');
  await page.waitForFunction(() => document.body.dataset.view === 'done', null, { timeout: 120_000 });
  await page.waitForFunction(() => !document.getElementById('error').hidden);
  assert.equal(await page.textContent('#error'), 'Not enough storage to save. Download this photo now, or delete some photos from the Library.');
  assert.equal(await page.getAttribute('#error', 'role'), 'alert');
  assert.equal(await page.evaluate(() => document.body.dataset.view), 'done', 'the result stays on screen');
  assert.equal(await activeId(page), 'download', 'focus on Download');
  const href = await page.getAttribute('#download', 'href');
  assert.match(href, /^blob:/);
  assert.equal(await page.getAttribute('#download', 'download'), 'sample-portrait-restored.png');
  await assertDownloads(page);
  assert.equal(await libraryCount(page), 0);
  assert.deepEqual(await idbCounts(page), { scans: 0, images: 0 }, 'the aborted save left nothing');
  assert.deepEqual(errors, []);
  await ctx.close();
});

const STORAGE_FULL = 'Not enough storage to save. Download this photo now, or delete some photos from the Library.';

// Real quota: CDP Storage.overrideQuotaForOrigin (measured on this Chromium: quota 1 byte makes the real save transaction fail).
test('REAL quota: with a 1-byte origin quota the save fails with the "Not enough storage" text, leaves no partial records, and the photo stays downloadable', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const { page, errors } = await openApp(ctx, srv);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Storage.overrideQuotaForOrigin', { origin: srv.url, quotaSize: 1 });
  await page.setInputFiles('#file-input', SAMPLE);
  await page.click('#restore');
  await page.waitForFunction(() => document.body.dataset.view === 'done', null, { timeout: 120_000 });
  await page.waitForFunction(() => !document.getElementById('error').hidden, null, { timeout: 30_000 });
  assert.equal(await page.textContent('#error'), STORAGE_FULL);
  assert.equal(await page.getAttribute('#error', 'role'), 'alert');
  assert.equal(await page.evaluate(() => document.body.dataset.view), 'done', 'the result stays on screen');
  assert.equal(await activeId(page), 'download');
  assert.equal(await libraryCount(page), 0);
  assert.deepEqual(await idbCounts(page), { scans: 0, images: 0 }, 'atomic: neither the scan nor an image remains');
  await assertDownloads(page);
  // lift the quota: the same app saves normally again (so the zero counts above were caused by the quota, not by a broken save)
  await cdp.send('Storage.overrideQuotaForOrigin', { origin: srv.url });
  await page.setInputFiles('#file-input', SAMPLE);
  await page.click('#restore');
  await page.waitForFunction(() => /^Saved to Library/.test(document.getElementById('toast').textContent), null, { timeout: 120_000 });
  assert.deepEqual(await idbCounts(page), { scans: 1, images: 2 });
  assert.deepEqual(errors, []);
  await ctx.close();
});

// Chromium CAN force an unexpected close: CDP Storage.clearDataForOrigin (storageTypes indexeddb) deletes the database under open
// connections and the browser fires IDBDatabase 'close' (this is what "Clear site data" does). Measured: onClose fires once.
test('unexpected close (site data cleared under an open tab): onClose runs, the app shows the Reload banner, library calls reject cleanly', { timeout: 120_000 }, async () => {
  const ctx = await browser.newContext();
  const { page, errors } = await openApp(ctx, srv);
  await seedScan(page, 'one.png');
  await page.reload(); await page.waitForFunction(() => document.querySelectorAll('#library-grid li').length === 1);
  assert.equal(await page.isVisible('#banner'), false, 'no banner while the connection is healthy');
  // a second, page-level connection with our own onClose hook, to prove the browser really fired 'close' (not just the app's banner)
  await page.evaluate(async () => {
    const s = await import('/js/storage.js'); window.__s = s; window.__closes = 0;
    window.__probe = await s.openDB({ onClose: () => { window.__closes++; } });
  });
  assert.equal(await page.evaluate(() => window.__s.isOpen(window.__probe)), true);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Storage.clearDataForOrigin', { origin: srv.url, storageTypes: 'indexeddb' });
  await page.waitForFunction(() => window.__closes === 1, null, { timeout: 15_000 });
  await page.waitForFunction(() => /The browser closed the photo library \(for example, site data was cleared\)\. Reload this tab\./.test(document.getElementById('banner-text').textContent), null, { timeout: 15_000 });
  assert.equal(await page.isVisible('#banner'), true);
  assert.equal(await page.getAttribute('#banner', 'role'), 'alert');
  assert.equal(await page.textContent('#banner-action'), 'Reload');
  // storage.js: the closed handle rejects with InvalidStateError for every operation, never throws synchronously
  const rejects = await page.evaluate(async () => {
    const s = window.__s, db = window.__probe, out = {};
    out.isOpen = s.isOpen(db);
    for (const [k, f] of Object.entries({ list: () => s.listScans(db), get: () => s.getImage(db, 'x', 'original'), del: () => s.deleteScan(db, 'x') })) {
      try { await f(); out[k] = 'resolved'; } catch (e) { out[k] = e.name; }
    }
    return out;
  });
  assert.deepEqual(rejects, { isOpen: false, list: 'InvalidStateError', get: 'InvalidStateError', del: 'InvalidStateError' });
  // the app: opening the stale tile gives the Reload text, no uncaught error
  await page.click('#library-grid li .tile-open');
  assert.match(await bannerText(page), /Reload/);
  assert.deepEqual(errors, [], 'no page error or console error after an unexpected close');
  // Reload recovers to an empty library
  await Promise.all([page.waitForEvent('load'), page.click('#banner-action')]);
  await page.waitForFunction(() => document.getElementById('library-empty').hidden === false, null, { timeout: 30_000 });
  assert.equal(await page.isVisible('#banner'), false);
  await ctx.close();
});

test('QuotaExceededError reaches storage callers as a real DOMException named QuotaExceededError', async () => {
  const ctx = await browser.newContext(); const page = await ctx.newPage(); await page.goto(srv.url + '/resources.html');
  await page.evaluate(() => import('/js/storage.js').then((s) => s.openDB()).then((db) => db.close()));
  await installStub(page, 'quota');
  assert.deepEqual(await directSave(page), { name: 'QuotaExceededError', isDOMException: true });
  assert.deepEqual(await idbCounts(page), { scans: 0, images: 0 });
  await ctx.close();
});

test('Reset with two real app tabs completes; the other tab shows the "changed in another tab" banner; its Delete shows the reload banner, not a page error', { timeout: 120_000 }, async () => {
  const ctx = await browser.newContext();
  const { page: a, errors: errA } = await openApp(ctx, srv);
  await seedScan(a, 'one.png');
  await a.reload(); await a.waitForFunction(() => document.querySelectorAll('#library-grid li').length === 1);
  const { page: b, errors: errB } = await openApp(ctx, srv);
  await b.waitForFunction(() => document.querySelectorAll('#library-grid li').length === 1);

  await a.click('#reset');
  await Promise.all([a.waitForEvent('load', { timeout: 30_000 }), a.click('#reset-confirm')]);       // NOT blocked: tab B closes its connection
  await a.waitForFunction(() => document.getElementById('library-empty').hidden === false);
  assert.equal(await libraryCount(a), 0);
  assert.deepEqual(await idbCounts(a), { scans: 0, images: 0 });

  await b.waitForFunction(() => /The library changed in another tab\. Reload this tab\./.test(document.getElementById('banner-text').textContent), null, { timeout: 15_000 });
  assert.equal(await b.isVisible('#banner'), true);
  assert.equal(await b.getAttribute('#banner', 'role'), 'alert');
  assert.equal(await b.textContent('#banner-action'), 'Reload');

  // tab B still shows the old tile. Delete on it must give the reload message, not a crash.
  await b.click('#library-grid li .btn-icon');
  await b.click('#delete-confirm');
  await b.waitForFunction(() => /no longer available in this tab/.test(document.getElementById('banner-text').textContent));
  assert.match(await b.textContent('#error'), /Reload this tab/);
  assert.equal(await b.isVisible('#banner-action'), true);
  // opening the stale tile and a restore's save get the same treatment (shown again on every storage action)
  await b.click('#library-grid li .tile-open');
  assert.match(await bannerText(b), /Reload/);
  assert.deepEqual(errB, [], 'no page error or console error in the stale tab');
  assert.deepEqual(errA, []);
  await Promise.all([b.waitForEvent('load'), b.click('#banner-action')]);
  await b.waitForFunction(() => document.getElementById('library-empty').hidden === false);
  assert.equal(await libraryCount(b), 0);
  await ctx.close();
});

test('resetAppData with a signal: AbortError while another connection blocks it; our handle is closed for good', { timeout: 30_000 }, async () => {
  const ctx = await browser.newContext(); const page = await ctx.newPage(); await page.goto(srv.url + '/resources.html');
  await seedScan(page);
  const other = await holdRawConnection(ctx, srv);
  const r = await page.evaluate(async () => {
    const s = await import('/js/storage.js'); const db = await s.openDB();
    const ctl = new AbortController(); let blocked = 0;
    const p = s.resetAppData({ db, signal: ctl.signal, onBlocked: () => { blocked++; setTimeout(() => ctl.abort(), 50); } }).then(() => 'resolved', (e) => e.name);
    // a regression (Reset ignoring onblocked) would never settle: report it instead of hanging
    const outcome = await Promise.race([p, new Promise((r) => setTimeout(() => r('HUNG (no settle in 10 s)'), 10_000))]);
    const after = outcome.startsWith('HUNG') ? 'n/a' : await s.listScans(db).then(() => 'ok', (e) => e.name);
    return { outcome, blocked, open: s.isOpen(db), after };
  });
  assert.deepEqual(r, { outcome: 'AbortError', blocked: 1, open: false, after: 'InvalidStateError' });
  await other.close(); await ctx.close();
});

test('Cancel reset while another connection blocks it: the Cancel reset button gives "Reset cancelled" and then a Reload banner', { timeout: 60_000 }, async () => {
  const ctx = await browser.newContext();
  const { page, errors } = await openApp(ctx, srv);
  await seedScan(page);
  await page.reload(); await page.waitForFunction(() => document.querySelectorAll('#library-grid li').length === 1);
  const other = await holdRawConnection(ctx, srv);
  await page.click('#reset'); await page.click('#reset-confirm');
  await page.waitForFunction(() => /finish resetting/.test(document.getElementById('banner-text').textContent), null, { timeout: 15_000 });
  assert.equal(await page.textContent('#banner-action'), 'Cancel reset');
  await page.click('#banner-action');
  await page.waitForFunction(() => /^Reset cancelled\. Reload the page to keep using the Library\./.test(document.getElementById('banner-text').textContent), null, { timeout: 15_000 });
  assert.equal(await page.textContent('#banner-action'), 'Reload', 'then a Reload banner');
  assert.equal(await page.isVisible('#banner'), true);
  // the app tab no longer has a usable connection: a library action says Reload, it does not throw
  await page.click('#library-grid li .tile-open');
  assert.match(await bannerText(page), /Reload/);
  assert.deepEqual(errors, []);
  await other.close();
  await ctx.close();
});

test('VersionError: a library written by a NEWER app makes this tab say it is older, with a Reload button; a restore still downloads', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const pre = await ctx.newPage(); await pre.goto(srv.url + '/resources.html');
  await pre.evaluate((name) => new Promise((res, rej) => { const q = indexedDB.open(name, 5); q.onupgradeneeded = () => {}; q.onsuccess = () => { q.result.close(); res(); }; q.onerror = () => rej(q.error); }), DB);
  await pre.close();
  const { page, errors } = await openApp(ctx, srv);
  assert.equal(await page.textContent('#banner-text'), 'This tab is older than the saved library. Reload to update the app.');
  assert.equal(await page.isVisible('#banner'), true);
  assert.equal(await page.textContent('#banner-action'), 'Reload');
  assert.equal(await libraryCount(page), 0);
  // the engine still works; the save can't happen, and the user is told to download
  await page.setInputFiles('#file-input', SAMPLE);
  await page.click('#restore');
  await page.waitForFunction(() => document.body.dataset.view === 'done', null, { timeout: 120_000 });
  await page.waitForFunction(() => !document.getElementById('error').hidden);
  assert.match(await page.textContent('#error'), /^This photo wasn't saved because the Library is closed\. Download it now, then reload this tab\.$/);
  assert.match(await page.getAttribute('#download', 'href'), /^blob:/);
  assert.equal(await activeId(page), 'download');
  assert.equal(await page.evaluate((name) => new Promise((r) => { const q = indexedDB.open(name); q.onsuccess = () => { r(q.result.version); q.result.close(); }; }), DB), 5, 'the newer database was not touched');
  assert.deepEqual(errors.filter((e) => !/VersionError|version/i.test(e)), []);
  await ctx.close();
});

test('a REAL migration: a case 1 that adds an index and rewrites records runs on upgrade, and the old scan and its Blobs survive', { timeout: 120_000 }, async () => {
  const ctx = await browser.newContext();
  const { page: oldApp } = await openApp(ctx, srv);                    // shipped code: DB v1
  await seedScan(oldApp, 'Old-Photo.PNG');
  assert.equal(await oldApp.evaluate((name) => new Promise((r) => { const q = indexedDB.open(name); q.onsuccess = () => { const d = q.result; r([d.version, [...d.transaction('scans').objectStore('scans').indexNames]]); d.close(); }; }), DB).then(String), '1,createdAt');
  deploy = 'migrate';
  try {
    const { page: newApp, errors } = await openApp(ctx, srv);          // "new deploy": DB_VERSION 2 + case 1; the old tab closes its connection
    await newApp.waitForFunction(() => document.querySelectorAll('#library-grid li').length === 1);
    const info = await newApp.evaluate(async (name) => {
      const q = await new Promise((res, rej) => { const r = indexedDB.open(name); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const store = q.transaction('scans').objectStore('scans');
      const out = { version: q.version, indexes: [...store.indexNames].sort(), stores: [...q.objectStoreNames].sort() };
      out.byName = await new Promise((res) => { const r = store.index('name').getAll('Old-Photo.PNG'); r.onsuccess = () => res(r.result.map((s) => [s.name, s.nameLower, s.width])); });
      q.close();
      const s = await import('/js/storage.js'); const db = await s.openDB(); const [scan] = await s.listScans(db);
      const o = await s.getImage(db, scan.id, 'original'), r = await s.getImage(db, scan.id, 'restored'); db.close();
      out.blobs = [o.type, o.size, r.type, r.size];
      return out;
    }, DB);
    assert.equal(info.version, 2);
    assert.deepEqual(info.indexes, ['createdAt', 'name'], 'case 1 ran: the new index exists next to the old one');
    assert.deepEqual(info.stores, ['images', 'scans']);
    assert.deepEqual(info.byName, [['Old-Photo.PNG', 'old-photo.png', 40]], 'case 1 rewrote the old record (nameLower) and kept its fields');
    assert.equal(info.blobs[0], 'image/png'); assert.ok(info.blobs[1] > 0); assert.equal(info.blobs[2], 'image/png'); assert.ok(info.blobs[3] > 0);
    // the superseded tab told its user to reload instead of blocking the upgrade
    await oldApp.waitForFunction(() => /changed in another tab/.test(document.getElementById('banner-text').textContent));
    assert.deepEqual(errors, []);
    // a fresh database at the new version goes through case 0 then case 1 (fall-through, no break)
    const fresh = await ctx.newPage(); await fresh.goto(srv.url + '/resources.html');
    const names = await fresh.evaluate(() => new Promise((res) => { const d = indexedDB.deleteDatabase('mig-fresh'); d.onsuccess = async () => {
      const s = await import('/js/storage.js'); const db = await s.openDB({ name: 'mig-fresh' });
      res([db.version, [...db.transaction('scans').objectStore('scans').indexNames].sort()]); db.close(); }; }));
    assert.deepEqual(names, [2, ['createdAt', 'name']], 'case 0 and case 1 both ran on a brand-new database');
  } finally { deploy = null; }
  await ctx.close();
});

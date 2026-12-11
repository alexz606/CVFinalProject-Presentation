// Real-browser end-to-end tests of the app page (owner: qa-test-engineer). Headless Chromium via the Playwright LIBRARY,
// against public/ served with the netlify.toml headers (scripts/serve.mjs, port 8210).
// Run: node --test --test-concurrency=1 "tests/e2e/*.test.mjs"
// Sibling files: storage-failures.test.mjs (atomic save, multi-tab, quota, migration), engine.test.mjs (worker supervision).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startApp, ROOT, SAMPLE, SAMPLE_PNG, SHOTS, ensureShots, watch, openApp, restoreSample, libraryCount, idbCounts, seedScan,
  holdRawConnection, activeId } from '../helpers/e2e.mjs';

let app, srv, browser, dbVersionOverride = null;
before(async () => {
  // transform simulates a NEW DEPLOY that bumps the database version, for the blocked-upgrade test.
  app = await startApp({
    port: 8210,
    transform: (p, body) => (p === '/js/storage.js' && dbVersionOverride)
      ? Buffer.from(body.toString().replace('export const DB_VERSION = 1;', `export const DB_VERSION = ${dbVersionOverride};`)) : body,
  });
  ({ srv, browser } = app);
  ensureShots();
});
after(() => app?.close());

const live = (page) => page.textContent('#live');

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

test('new UI contract: Choose photo button, hidden file input, plain status text, Details, one live region, slider role', async () => {
  const ctx = await browser.newContext();
  const { page, errors } = await openApp(ctx, srv, { waitReady: false });
  assert.equal(await page.textContent('#engine-text'), 'Preparing the photo engine…');
  assert.match(await page.textContent('#engine-details-text'), /Loading OpenCV/);
  await page.waitForFunction(() => document.body.dataset.engine === 'ready', null, { timeout: 90_000 });
  assert.equal(await page.textContent('#engine-text'), 'Ready');
  assert.match(await page.textContent('details.engine-details > p#engine-details-text'), /^OpenCV 4\.12\.0 · FSRCNN super resolution loaded$/);
  assert.equal(await page.evaluate(() => document.querySelector('details.engine-details').open), false, 'details are closed by default');
  // #choose-photo opens the file chooser; the input itself is out of the tab order and hidden from assistive tech
  const input = page.locator('#file-input');
  assert.equal(await input.getAttribute('tabindex'), '-1');
  assert.equal(await input.getAttribute('aria-hidden'), 'true');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#choose-photo')]);
  await chooser.setFiles(SAMPLE);
  await page.waitForFunction(() => document.body.dataset.view === 'ready');
  assert.equal(await page.evaluate(() => document.getElementById('compare-range')), null, '#compare-range is gone');
  assert.equal(await page.getAttribute('#compare', 'role'), 'slider');
  assert.equal(await page.locator('p#live[role=status]').count(), 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

// BUG for frontend-engineer (Theo): index.html also gives #toast role=status aria-live=polite. ux-flow.md says the toast is
// "announced by the done live region, not twice", and the brief says p#live is the single live region. todo = reported, not blocking.
test('p#live is the only polite live region (the toast must not announce a second time)', { todo: 'BUG-1 #toast has role=status aria-live=polite (Theo)' }, async () => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(srv.url + '/');
  const regions = await page.$$eval('[role=status], [aria-live]', (els) => els.map((e) => e.id));
  assert.deepEqual(regions, ['live']);
  await ctx.close();
});

test('upload -> restore (FSRCNN) -> saved -> reload -> still in the library; Blobs are real; no console errors', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const { page, errors } = await openApp(ctx, srv);
  assert.equal(await libraryCount(page), 0);
  assert.deepEqual(await idbCounts(page), { scans: 0, images: 0 });
  await restoreSample(page);
  // toast: "Saved to Library" with a View link (it points at the library)
  assert.equal(await page.evaluate(() => document.getElementById('toast').firstChild.textContent), 'Saved to Library');
  assert.equal(await page.textContent('#toast a'), 'View');
  assert.equal(await page.getAttribute('#toast a', 'href'), '#library');
  assert.match(await page.textContent('#engine-text'), /^(Scratches repaired|Restored)$/);
  assert.match(await page.textContent('#info-enlarge'), /Enlarged 2× with an AI model/);
  assert.match(await page.textContent('#info-size'), /960 × 1200 px/);           // 480x600 sample, enlarged 2x
  assert.equal(await libraryCount(page), 1);
  assert.deepEqual(await idbCounts(page), { scans: 1, images: 2 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(SHOTS, 'main-after-restore.png') });

  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('#library-grid li').length === 1);
  assert.match(await page.textContent('#library-grid li .tile-name'), /sample-portrait\.jpg/);
  await page.click('#library-grid li .tile-open');
  await page.waitForFunction(() => document.body.dataset.view === 'done' && document.getElementById('img-after').naturalWidth === 960);
  const sampleBytes = fs.statSync(SAMPLE).size;
  // IndexedDB holds the original and the restored image as real Blobs: right MIME type, real size, name and date
  const stored = await page.evaluate(async () => {
    const s = await import('/js/storage.js'); const db = await s.openDB();
    const [scan] = await s.listScans(db); const o = await s.getImage(db, scan.id, 'original'), r = await s.getImage(db, scan.id, 'restored');
    db.close();
    return { name: scan.name, created: typeof scan.createdAt, thumb: scan.thumb instanceof Blob && [scan.thumb.type, scan.thumb.size],
      o: o instanceof Blob && [o.type, o.size], r: r instanceof Blob && [r.type, r.size] };
  });
  assert.equal(stored.name, 'sample-portrait.jpg'); assert.equal(stored.created, 'number');
  assert.equal(stored.o[0], 'image/jpeg', 'the original keeps the MIME type of the upload');
  assert.equal(stored.o[1], sampleBytes, 'the original is stored byte for byte (size equals the uploaded file)');
  assert.equal(stored.r[0], 'image/png'); assert.ok(stored.r[1] > 0, 'restored Blob size > 0');
  assert.ok(stored.r[1] > 10_000, `restored PNG is a real image (${stored.r[1]} bytes)`);
  assert.equal(stored.thumb[0], 'image/jpeg'); assert.ok(stored.thumb[1] > 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a PNG upload is stored with MIME image/png (the stored type follows the upload, not a constant)', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const { page } = await openApp(ctx, srv);
  await restoreSample(page, SAMPLE_PNG);
  const o = await page.evaluate(async () => {
    const s = await import('/js/storage.js'); const db = await s.openDB();
    const [scan] = await s.listScans(db); const b = await s.getImage(db, scan.id, 'original'); db.close();
    return [scan.name, b.type, b.size];
  });
  assert.equal(o[0], 'sample-portrait-clean.png'); assert.equal(o[1], 'image/png'); assert.equal(o[2], fs.statSync(SAMPLE_PNG).size);
  await ctx.close();
});

test('the page stays responsive while the worker restores (no long main-thread stalls)', { timeout: 240_000 }, async (t) => {
  const ctx = await browser.newContext();
  const { page } = await openApp(ctx, srv);
  await page.setInputFiles('#file-input', path.join(ROOT, 'test_set/PHoto 8.jpg'));      // 1024 px: a heavier job
  await page.evaluate(() => {
    window.__gaps = []; let last = performance.now();
    window.__tick = setInterval(() => { const t = performance.now(); window.__gaps.push(t - last); last = t; }, 20);
  });
  await page.click('#restore');
  await page.waitForFunction(() => document.body.dataset.view === 'working');
  assert.equal(await page.textContent('#engine-text'), 'Restoring…');
  // a real UI interaction during the job: open the Details disclosure
  await page.click('details.engine-details summary');
  assert.equal(await page.evaluate(() => document.querySelector('details.engine-details').open), true, 'UI events are handled during the job');
  await page.waitForFunction(() => document.body.dataset.view === 'done', null, { timeout: 180_000 });
  const { max, n } = await page.evaluate(() => { clearInterval(window.__tick); return { max: Math.max(...window.__gaps), n: window.__gaps.length }; });
  t.diagnostic(`main-thread timer: ${n} ticks during the job, longest gap ${max.toFixed(0)} ms`);
  assert.ok(n > 20, `timer ran ${n} times during the job`);
  assert.ok(max < 400, `longest main-thread gap during restore was ${max.toFixed(0)} ms`);
  await ctx.close();
});

test('Cancel stops the worker, says so plainly, puts focus on Restore, and the engine comes back ready', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const { page } = await openApp(ctx, srv);
  await page.setInputFiles('#file-input', path.join(ROOT, 'test_set/Photo 11.jpg'));
  await page.click('#restore');
  await page.waitForFunction(() => document.body.dataset.view === 'working');
  await page.click('#cancel');
  await page.waitForFunction(() => document.body.dataset.view === 'ready');
  assert.equal(await page.evaluate(() => document.getElementById('toast').textContent), 'Stopped. Your original photo is untouched.');
  assert.equal(await activeId(page), 'restore', 'focus goes to Restore after Cancel');
  await page.waitForFunction(() => document.body.dataset.engine === 'ready', null, { timeout: 90_000 });
  assert.equal(await libraryCount(page), 0, 'a cancelled restore is not saved');
  assert.deepEqual(await idbCounts(page), { scans: 0, images: 0 });
  // ... and a new job works afterwards
  await page.click('#restore');
  await page.waitForFunction(() => document.body.dataset.view === 'done', null, { timeout: 120_000 });
  await ctx.close();
});

test('focus: Cancel while working, Download when done; compare slider keys; announcements in the one live region', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const { page, errors } = await openApp(ctx, srv);
  await page.setInputFiles('#file-input', SAMPLE);
  await page.waitForFunction(() => document.body.dataset.view === 'ready');
  assert.equal(await activeId(page), 'restore', 'focus on Restore once the photo is added');
  await page.waitForFunction(() => document.getElementById('live').textContent === 'Photo added');
  await page.click('#restore');
  await page.waitForFunction(() => document.body.dataset.view === 'working');
  await page.waitForFunction(() => document.activeElement?.id === 'cancel');
  await page.waitForFunction(() => document.body.dataset.view === 'done', null, { timeout: 120_000 });
  await page.waitForFunction(() => document.activeElement?.id === 'download');
  assert.equal(await activeId(page), 'download', 'focus on Download when done');
  await page.waitForFunction(() => document.getElementById('live').textContent === 'Restored. Drag the photo to compare.');
  await page.waitForFunction(() => document.querySelectorAll('#library-grid li').length === 1);
  assert.equal(await activeId(page), 'download', 'saving to the library does not steal focus');

  // compare slider: role=slider, arrows +-5, PageUp/PageDown +-25, Home/End
  const slider = page.locator('#compare');
  const state = async () => ({ now: await slider.getAttribute('aria-valuenow'), text: await slider.getAttribute('aria-valuetext') });
  assert.equal(await slider.getAttribute('aria-valuemin'), '0'); assert.equal(await slider.getAttribute('aria-valuemax'), '100');
  assert.deepEqual(await state(), { now: '50', text: '50% restored' });
  await slider.focus();
  const steps = [['ArrowRight', 55], ['ArrowRight', 60], ['ArrowLeft', 55], ['ArrowUp', 60], ['ArrowDown', 55], ['PageUp', 80], ['PageDown', 55],
    ['PageDown', 30], ['PageDown', 5], ['PageDown', 0], ['ArrowLeft', 0], ['Home', 0], ['ArrowRight', 5], ['End', 100], ['ArrowRight', 100], ['PageUp', 100], ['ArrowLeft', 95]];
  for (const [key, want] of steps) {
    await page.keyboard.press(key);
    assert.deepEqual(await state(), { now: String(want), text: `${100 - want}% restored` }, `after ${key}`);
  }
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('after-clip')).clipPath), 'inset(0px 0px 0px 95%)', 'the picture follows the value');
  // a key the slider does not own is left alone (Tab moves on)
  await page.keyboard.press('Tab');
  assert.notEqual(await activeId(page), 'compare');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('delete: Cancel is the default, Esc keeps the photo, confirm deletes it, and it is gone after a reload', { timeout: 120_000 }, async () => {
  const ctx = await browser.newContext();
  const { page, errors } = await openApp(ctx, srv);
  await seedScan(page, 'first.png'); await seedScan(page, 'second.png');
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('#library-grid li').length === 2);
  assert.deepEqual(await idbCounts(page), { scans: 2, images: 4 });
  const ids = await page.$$eval('#library-grid li', (l) => l.map((x) => x.dataset.id));
  const del = (n) => page.locator(`#library-grid li:nth-child(${n}) .btn-icon`);

  // Esc: dialog closes, nothing deleted, focus back on that tile's Delete button
  await del(1).click();
  assert.equal(await page.evaluate(() => document.getElementById('delete-dialog').open), true);
  assert.equal(await page.textContent('#delete-title'), "Delete this photo? This can't be undone.");
  assert.equal(await page.evaluate(() => { const a = document.activeElement; return [a.closest('dialog')?.id, a.value, a.textContent.trim()]; }).then(String), 'delete-dialog,cancel,Cancel', 'the default (focused) button is Cancel');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.getElementById('delete-dialog').open);
  assert.equal(await libraryCount(page), 2);
  assert.deepEqual(await idbCounts(page), { scans: 2, images: 4 }, 'Esc deleted nothing');
  assert.match(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), /^Delete /, 'focus returns to Delete');

  // The Cancel button itself also keeps it
  await del(1).click();
  await page.click('#delete-dialog button[value=cancel]');
  await page.waitForFunction(() => !document.getElementById('delete-dialog').open);
  assert.deepEqual(await idbCounts(page), { scans: 2, images: 4 });

  // Confirm: tile removed, announced, focus on the next tile, both images deleted too
  await del(1).click();
  await page.click('#delete-confirm');
  await page.waitForFunction(() => document.querySelectorAll('#library-grid li').length === 1);
  await page.waitForFunction(() => document.getElementById('live').textContent === 'Photo deleted');
  assert.deepEqual(await idbCounts(page), { scans: 1, images: 2 });
  assert.equal(await page.evaluate(() => document.activeElement.classList.contains('tile-open') && !!document.activeElement.closest('#library-grid li')), true, 'focus moves to the next tile');
  assert.equal(await page.getAttribute('#library-grid li', 'data-id'), ids[1]);

  // gone after a reload (persistence of the deletion)
  await page.reload();
  await page.waitForFunction(() => document.getElementById('library-empty').hidden === true);
  assert.equal(await libraryCount(page), 1);
  assert.equal(await page.getAttribute('#library-grid li', 'data-id'), ids[1]);
  assert.deepEqual(await idbCounts(page), { scans: 1, images: 2 });
  const leftovers = await page.evaluate(async (id) => { const s = await import('/js/storage.js'); const db = await s.openDB(); const r = [await s.getImage(db, id, 'original'), await s.getImage(db, id, 'restored')]; db.close(); return r; }, ids[0]);
  assert.deepEqual(leftovers, [undefined, undefined], 'the deleted scan left no image behind');

  // deleting the last photo: focus goes to Choose photo, empty text is back
  await del(1).click(); await page.click('#delete-confirm');
  await page.waitForFunction(() => document.getElementById('library-empty').hidden === false);
  assert.equal(await activeId(page), 'choose-photo');
  assert.deepEqual(await idbCounts(page), { scans: 0, images: 0 });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('camera: Take photo -> Capture (fake camera) loads the frame', { timeout: 120_000 }, async () => {
  const ctx = await browser.newContext({ permissions: ['camera'] });
  const { page, errors } = await openApp(ctx, srv);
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
  const { page } = await openApp(ctx, srv);
  await restoreSample(page);
  assert.equal(await libraryCount(page), 1);
  await page.click('#reset');
  assert.equal(await page.evaluate(() => { const a = document.activeElement; return a.closest('dialog')?.id + ':' + a.value; }), 'reset-dialog:cancel', 'default is Cancel');
  await Promise.all([page.waitForEvent('load'), page.click('#reset-confirm')]);
  await page.waitForFunction(() => document.getElementById('library-empty').hidden === false);
  assert.equal(await libraryCount(page), 0);
  assert.deepEqual(await idbCounts(page), { scans: 0, images: 0 });
  await ctx.close();
});

test('Reset blocked by another open connection: banner asks to close it, then finishes', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const { page } = await openApp(ctx, srv);
  await seedScan(page);
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('#library-grid li').length === 1);
  const other = await holdRawConnection(ctx, srv);          // an old tab that ignores versionchange
  await page.click('#reset');
  await page.click('#reset-confirm');
  await page.waitForFunction(() => /Close the other tabs of Old Photo Restorer to finish resetting/.test(document.getElementById('banner-text').textContent));
  assert.equal(await page.isVisible('#banner'), true);
  assert.equal(await page.textContent('#banner-action'), 'Cancel reset');
  assert.equal(await activeId(page), 'banner-action', 'focus is on Cancel reset');
  await Promise.all([page.waitForEvent('load', { timeout: 30_000 }), other.close()]);
  await page.waitForFunction(() => document.getElementById('library-empty').hidden === false);
  assert.equal(await libraryCount(page), 0);
  await ctx.close();
});

test('blocked upgrade across two pages: the new version shows a banner until the old tab closes', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const { page: oldApp } = await openApp(ctx, srv);
  await seedScan(oldApp);
  await oldApp.reload();
  await oldApp.waitForFunction(() => document.querySelectorAll('#library-grid li').length === 1);
  const stuck = await holdRawConnection(ctx, srv, 1);       // a tab holding v1 without an onversionchange handler
  dbVersionOverride = 2;                                    // "deploy" a new version with DB_VERSION = 2
  try {
    const newApp = await ctx.newPage();
    await newApp.goto(srv.url + '/');
    await newApp.waitForFunction(() => /finish updating/.test(document.getElementById('banner-text').textContent) && !document.getElementById('banner').hidden);
    // our own old tab closed its connection and tells the user to reload
    await oldApp.waitForFunction(() => /changed in another tab/.test(document.getElementById('banner-text').textContent));
    assert.equal(await oldApp.isVisible('#banner-action'), true);
    assert.equal(await oldApp.textContent('#banner-action'), 'Reload');
    await stuck.close();                                    // the upgrade can now run
    await newApp.waitForFunction(() => document.getElementById('banner').hidden && document.querySelectorAll('#library-grid li').length === 1);
    const v = await newApp.evaluate(() => new Promise((r) => { const q = indexedDB.open('old-photo-restorer'); q.onsuccess = () => { r(q.result.version); q.result.close(); }; }));
    assert.equal(v, 2);
  } finally { dbVersionOverride = null; }
  await ctx.close();
});

test('BusyError: two restores in the same tick leave the page working, focus on Cancel; only one scan is saved', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  const { page, errors } = await openApp(ctx, srv);
  await page.setInputFiles('#file-input', SAMPLE);
  await page.waitForFunction(() => document.body.dataset.view === 'ready');
  const r = await page.evaluate(() => {
    const form = document.getElementById('controls');
    form.requestSubmit(); form.requestSubmit();               // the second restore() hits the busy slot synchronously
    return null;
  });
  await page.waitForTimeout(300);                             // let the rejected second call reach main.js's handler
  assert.equal(r, null);
  assert.equal(await page.evaluate(() => document.body.dataset.view), 'working', 'the first job is still shown as working');
  assert.equal(await page.isHidden('#error'), true, 'no error text for a busy rejection');
  assert.equal(await activeId(page), 'cancel', 'focus stays on Cancel');
  assert.equal(await page.evaluate(() => document.getElementById('progress-wrap').hidden), false);
  await page.waitForFunction(() => document.body.dataset.view === 'done', null, { timeout: 120_000 });   // job 1 finishes normally
  await page.waitForFunction(() => document.querySelectorAll('#library-grid li').length === 1);
  assert.deepEqual(await idbCounts(page), { scans: 1, images: 2 }, 'exactly one scan');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('TimeoutError: a stuck worker shows the plain message, focus on Restore, the worker is replaced, the next job works', { timeout: 240_000 }, async () => {
  const ctx = await browser.newContext();
  let served = 0;
  // The first worker script is a stub that reports ready and then never answers a restore (a stuck worker). Later ones are real.
  await ctx.route('**/js/cv-worker.js', (route) => (served++ === 0
    ? route.fulfill({ contentType: 'text/javascript', body: "postMessage({ type: 'ready', version: 'stub', sr: false, heapBytes: 1 }); onmessage = () => {};" })
    : route.continue()));
  const { page, errors } = await openApp(ctx, srv);
  assert.match(await page.textContent('#engine-details-text'), /OpenCV stub/, 'the stub worker is running');
  await page.evaluate(() => { window.__app.engine.jobTimeoutMs = 400; });          // do not wait 120 s
  await page.setInputFiles('#file-input', SAMPLE);
  await page.click('#restore');
  await page.waitForFunction(() => document.body.dataset.view === 'working');
  await page.waitForFunction(() => document.body.dataset.view === 'ready', null, { timeout: 10_000 });
  assert.equal(await page.textContent('#error'), 'The photo engine stopped responding. Try again.');
  assert.equal(await page.isVisible('#error'), true);
  assert.equal(await activeId(page), 'restore');
  assert.equal(await page.evaluate(() => window.__app.engine.restarts), 1, 'the stuck worker was replaced');
  assert.equal(await libraryCount(page), 0);
  await page.evaluate(() => { window.__app.engine.jobTimeoutMs = 120_000; });       // back to the real budget for the next job
  await page.waitForFunction(() => document.body.dataset.engine === 'ready' && /OpenCV 4\.12/.test(document.getElementById('engine-details-text').textContent), null, { timeout: 90_000 });
  await page.click('#restore');                                                       // the next job works on the real worker
  await page.waitForFunction(() => document.body.dataset.view === 'done', null, { timeout: 120_000 });
  assert.equal(await page.isHidden('#error'), true, 'the error is cleared by the next attempt');
  assert.deepEqual(errors.filter((e) => !/Failed to load resource/.test(e)), []);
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
  const { page } = await openApp(ctx, srv);
  await restoreSample(page);
  for (const p of ['/how-it-works.html', '/resources.html']) await page.goto(srv.url + p);
  assert.deepEqual([...origins].filter((o) => o !== srv.url && !o.startsWith('blob:') && o !== 'null'), []);
  await ctx.close();
});

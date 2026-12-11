// Worker supervision against the REAL worker + opencv.js in headless Chromium (owner: qa-test-engineer; ported from Otto's scratch checks).
// Contract: docs/contracts/worker-protocol.md (v1.2), engine.js. Server on port 8212. The page under test is /resources.html
// (it has no app code, so each test builds its own Engine from /js/engine.js).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/e2e.mjs';

let app, page; const errors = [];
before(async () => {
  app = await startApp({ port: 8212 });
  page = await app.browser.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(app.srv.url + '/resources.html');
  await page.evaluate(async () => {
    const { Engine } = await import('/js/engine.js');
    window.Engine = Engine;
    window.img = (w, h, bytes) => ({ width: w, height: h, data: new Uint8ClampedArray(bytes ?? w * h * 4).fill(128) });
    window.track = (e) => { const s = []; e.addEventListener('state', (ev) => s.push(ev.detail.state)); return s; };
    window.waitReady = (e) => new Promise((r) => { if (e.info) return r(e.info); e.addEventListener('state', function f(ev) { if (ev.detail.state === 'ready') { e.removeEventListener('state', f); r(ev.detail); } }); });
  });
});
after(() => app?.close());

test('cancel while OpenCV loads rejects at once with AbortError; a same-tick second restore is a BusyError; no restart is needed', { timeout: 120_000 }, async () => {
  const r = await page.evaluate(async () => {
    const e = new Engine(); const states = track(e);
    const t0 = performance.now();
    const p1 = e.restore(img(32, 32), { enlarge: 1 }).then(() => 'resolved', (x) => x.name + ':' + x.message);
    const p2 = e.restore(img(32, 32), { enlarge: 1 }).then(() => 'resolved', (x) => x.name + ':' + x.message);   // same tick
    await new Promise((r) => setTimeout(r, 50));          // OpenCV is still loading
    const loadingAtCancel = !e.info;
    e.cancel();
    const r1 = await p1; const ms = performance.now() - t0;
    const r2 = await p2;
    const info = await waitReady(e);                       // the load keeps going: no restart needed
    const after = await e.restore(img(64, 48), { enlarge: 1, denoise: 'low' });
    e.teardown();
    return { r1, r2, ms, loadingAtCancel, restarts: e.restarts, sr: info.sr, srError: info.srError, states, after: [after.width, after.height] };
  });
  assert.ok(r.loadingAtCancel, 'the cancel happened during the load');
  assert.equal(r.r1, 'AbortError:cancelled');
  assert.ok(r.ms < 1000, `cancel took ${r.ms} ms`);
  assert.match(r.r2, /^BusyError:/);
  assert.equal(r.restarts, 0, 'cancel while loading does not recycle the worker');
  assert.equal(r.sr, true, 'FSRCNN loaded and passed the self-test in the browser: ' + r.srError);
  assert.deepEqual(r.after, [64, 48]);
});

test('a second restore() while one runs is a BusyError and does not disturb the first', { timeout: 120_000 }, async () => {
  const r = await page.evaluate(async () => {
    const e = new Engine(); await e.start();
    const p1 = e.restore(img(200, 150), { enlarge: 1 });
    const second = await e.restore(img(8, 8), {}).then(() => 'resolved', (x) => x.name);
    const first = await p1;
    e.teardown();
    return { second, first: [first.width, first.height], restarts: e.restarts };
  });
  assert.equal(r.second, 'BusyError'); assert.deepEqual(r.first, [200, 150]); assert.equal(r.restarts, 0);
});

test('a job error (bad buffer, bad params) recycles the worker; the next job works; unknown keys are dropped', { timeout: 180_000 }, async () => {
  const r = await page.evaluate(async () => {
    const e = new Engine(); const states = track(e);
    await e.start();
    const err1 = await e.restore(img(100, 100, 10), {}).then(() => 'resolved', (x) => x.message);
    const restartsAfter1 = e.restarts, workerGone = !e.info;
    await waitReady(e);
    const err2 = await e.restore(img(16, 16), { enlarge: 3 }).then(() => 'resolved', (x) => x.message);
    await waitReady(e);
    const ok = await e.restore(img(40, 30), { enlarge: 2, sharpen: 99, maxWorkSide: 1e9 });
    const restartsEnd = e.restarts;
    e.teardown();
    return { err1, err2, restartsAfter1, workerGone, restartsEnd, states, ok: [ok.width, ok.height, ok.enlargeMethod] };
  });
  assert.match(r.err1, /buffer is 10 bytes, expected width\*height\*4 = 40000/);
  assert.equal(r.restartsAfter1, 1); assert.ok(r.workerGone);
  assert.match(r.err2, /enlarge must be 1 or 2/);
  assert.equal(r.restartsEnd, 2);
  assert.deepEqual(r.ok, [80, 60, 'fsrcnn-x2'], 'the page cannot override maxWorkSide; sharpen is clamped, not rejected');
  assert.ok(r.states.includes('restarting'));
});

test('a heap over the limit recycles after a good result; the liveness timeout recycles a silent job; service resumes', { timeout: 180_000 }, async () => {
  const r = await page.evaluate(async () => {
    const e = new Engine({ heapLimitBytes: 1 }); await e.start();
    const res = await e.restore(img(32, 32), { enlarge: 1 });
    const heapRecycled = e.restarts;
    await waitReady(e);
    e.jobTimeoutMs = 1;                                     // no message can arrive within 1 ms
    const t = await e.restore(img(600, 400), {}).then(() => 'resolved', (x) => x.name);
    const restarts = e.restarts;
    await waitReady(e); e.jobTimeoutMs = 120_000;
    const ok = await e.restore(img(32, 32), { enlarge: 1 });
    e.teardown();
    return { heapBytes: res.heapBytes, heapRecycled, t, restarts, ok: ok.width };
  });
  assert.ok(r.heapBytes > 0);
  assert.equal(r.heapRecycled, 1, 'result with heapBytes > limit recycles');
  assert.equal(r.t, 'TimeoutError'); assert.equal(r.restarts, 2);
  assert.equal(r.ok, 32);
});

test('the heartbeat re-arms the liveness timer: a job longer than jobTimeoutMs but chatty completes; progress only rises; result has srError', { timeout: 180_000 }, async () => {
  const r = await page.evaluate(async () => {
    const e = new Engine(); await e.start();
    const fr = [], stages = []; let last = performance.now(); const t0 = last; const gaps = [];
    const res = await e.restore(img(1200, 900), {}, { onProgress: (stage, f) => { const n = performance.now(); gaps.push(n - last); last = n; fr.push(f); stages.push(stage); } });
    const total = performance.now() - t0, maxGap = Math.max(...gaps, performance.now() - last);
    // second run: a liveness budget between the longest gap and the whole duration
    e.jobTimeoutMs = Math.min(total * 0.9, maxGap * 1.5 + 500);
    const r2 = await e.restore(img(1200, 900), {}).then(() => 'ok', (x) => x.name);
    e.teardown();
    return { total, maxGap, jobTimeoutMs: e.jobTimeoutMs, r2, restarts: e.restarts, fr, stages, hasSrError: 'srError' in res, srError: res.srError, method: res.enlargeMethod, keys: Object.keys(res).sort() };
  });
  assert.ok(r.maxGap < 2000, 'the heartbeat keeps the silent gap short: ' + r.maxGap);
  assert.ok(r.total > r.jobTimeoutMs, `the job (${r.total.toFixed(0)} ms) outlasts the liveness budget (${r.jobTimeoutMs.toFixed(0)} ms)`);
  assert.equal(r.r2, 'ok'); assert.equal(r.restarts, 0);
  // protocol v1.2: progress fractions never decrease; repeats (heartbeats) are allowed; every fraction is within 0..1
  assert.ok(r.fr.length >= 5, `got ${r.fr.length} progress messages`);
  for (let i = 1; i < r.fr.length; i++) assert.ok(r.fr[i] >= r.fr[i - 1], `fraction fell at #${i}: ${r.fr[i - 1]} -> ${r.fr[i]} (${r.stages[i - 1]} -> ${r.stages[i]})`);
  assert.ok(r.fr.every((f) => f >= 0 && f <= 1));
  assert.deepEqual([...new Set(r.stages)], ['detect', 'scratches', 'denoise', 'sharpen', 'enlarge']);
  assert.equal(r.hasSrError, true, 'the result message carries the srError key');
  assert.equal(r.srError, null, 'null unless FSRCNN fell back to Lanczos mid-job');
  assert.equal(r.method, 'fsrcnn-x2');
  for (const k of ['buffer', 'damaged', 'enlargeMethod', 'heapBytes', 'height', 'id', 'scratchesPerMP', 'specksPerMP', 'srError', 'timings', 'type', 'width']) assert.ok(r.keys.includes(k), `result has ${k}`);
});

test('a worker that fails to start: engine.start() rejects once and reports state error (no hang)', { timeout: 60_000 }, async () => {
  const ctx = await app.browser.newContext();
  const p = await ctx.newPage();
  await p.route('**/vendor/opencv*.js', (route) => route.abort());          // engine 404 / offline
  await p.goto(app.srv.url + '/');
  await p.waitForFunction(() => document.body.dataset.engine === 'error', null, { timeout: 30_000 });
  assert.equal(await p.textContent('#engine-text'), "The photo engine couldn't start. Check your connection, then try again.");
  assert.equal(await p.isVisible('#engine-retry'), true);
  await p.unroute('**/vendor/opencv*.js');
  await p.click('#engine-retry');
  await p.waitForFunction(() => document.body.dataset.engine === 'ready', null, { timeout: 60_000 });
  assert.equal(await p.isHidden('#engine-retry'), true);
  await ctx.close();
});

test('no page errors in the engine page', () => assert.deepEqual(errors, []));

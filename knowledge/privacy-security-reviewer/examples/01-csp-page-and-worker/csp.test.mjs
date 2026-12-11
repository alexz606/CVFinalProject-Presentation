import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { serve } from '../../../_tools/serve.mjs';
import { withBrowser } from '../../../_tools/browser.mjs';
import { OPENCV_PATH } from '../../../_tools/opencv.mjs';
import { headersFromNetlifyFile } from '../../../_tools/netlify-headers.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
// The REAL recommended _headers from the Netlify engineer's knowledge, applied with Netlify's parser.
const HEADERS = here('../../../netlify-deploy-engineer/examples/01-headers-validate/site/public/_headers');
const FAKE_CAMERA = { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] };

async function runSite(headersFile) {
  const srv = await serve(here('./public/'), { headers: await headersFromNetlifyFile(headersFile), extra: { '/vendor/opencv-4.12.0.js': OPENCV_PATH } });
  try {
    return await withBrowser(async (browser) => {
      const page = await browser.newPage();
      const resp = await page.goto(srv.url + '/');
      const pageCsp = resp.headers()['content-security-policy'];
      const workerCsp = (await page.request.get(srv.url + '/js/cv-worker.js')).headers()['content-security-policy'];
      await page.waitForFunction(() => window.results, null, { timeout: 60_000 });
      return { results: await page.evaluate(() => window.results), pageCsp, workerCsp };
    }, FAKE_CAMERA);
  } finally { await srv.close(); }
}

test('recommended headers: page is locked down, worker runs opencv.js, nothing leaves the origin', { timeout: 120_000 }, async () => {
  const { results: r, pageCsp, workerCsp } = await runSite(HEADERS);
  assert.doesNotMatch(pageCsp, /unsafe-eval/);
  assert.match(workerCsp, /'unsafe-eval'/);
  assert.equal(r.pageEval, 'EvalError', 'eval blocked on the page');
  assert.equal(r.inlineRan, false, 'inline script blocked');
  assert.equal(r.pageFetch, 'TypeError', 'cross-origin fetch from the page blocked');
  assert.ok(r.violations.some((v) => v.startsWith('connect-src https://tracker.example')));
  assert.equal(r.camera, 'granted', 'camera=(self) allows our own page');
  assert.equal(r.worker.status, 'ready', JSON.stringify(r.worker));
  assert.equal(r.worker.matValue, 7, 'cv.Mat works in the worker');
  assert.equal(r.worker.workerFetch, 'TypeError', 'cross-origin fetch from the worker blocked too');
});

test("worker CSP without 'unsafe-eval' → opencv.js cannot initialise (Embind uses new Function)", { timeout: 120_000 }, async () => {
  const { results: r } = await runSite(here('./fixtures/no-unsafe-eval.headers'));
  assert.notEqual(r.worker.status, 'ready', JSON.stringify(r.worker));
  assert.match(r.worker.message, /EvalError: Evaluating a string as JavaScript violates the following Content Security Policy directive/);
});

test('Permissions-Policy camera=() blocks getUserMedia even with a camera available', { timeout: 120_000 }, async () => {
  const { results: r } = await runSite(here('./fixtures/no-camera.headers'));
  assert.equal(r.camera, 'NotAllowedError');
});

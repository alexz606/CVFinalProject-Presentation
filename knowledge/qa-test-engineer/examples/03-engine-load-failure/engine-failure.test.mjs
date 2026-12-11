import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { serve } from '../../../_tools/serve.mjs';
import { withBrowser } from '../../../_tools/browser.mjs';
import { OPENCV_PATH } from '../../../_tools/opencv.mjs';

const dir = fileURLToPath(new URL('./public/', import.meta.url));

test('opencv.js 404 → clear error + Try again → recovers once the file is back', { timeout: 120_000 }, async () => {
  const srv = await serve(dir, { extra: { '/vendor/opencv.js': OPENCV_PATH } });
  try {
    await withBrowser(async (browser) => {
      const context = await browser.newContext();
      await context.route('**/vendor/opencv.js', (r) => r.fulfill({ status: 404, body: 'not found' }));  // workers' requests too
      const page = await context.newPage();
      await page.goto(srv.url);
      await page.getByRole('status').filter({ hasText: "couldn't start" }).waitFor({ timeout: 10_000 });
      assert.match(await page.evaluate(() => window.lastFailure), /^error/);

      await context.unroute('**/vendor/opencv.js');                         // "connection is back"
      await page.getByRole('button', { name: 'Try again' }).click();
      await page.getByRole('status').filter({ hasText: 'Ready' }).waitFor({ timeout: 60_000 });
      assert.match(await page.evaluate(() => window.engineVersion), /^\d+\.\d+/);
    });
  } finally { await srv.close(); }
});

test('a download that never finishes hits the load timeout instead of spinning forever', { timeout: 60_000 }, async () => {
  const srv = await serve(dir, { extra: { '/vendor/opencv.js': OPENCV_PATH }, delay: { '/vendor/opencv.js': 10_000 } }); // very slow network
  try {
    await withBrowser(async (browser) => {
      const context = await browser.newContext();
      const page = await context.newPage();
      await page.goto(srv.url + '/?timeout=1000');
      await page.getByRole('status').filter({ hasText: "couldn't start" }).waitFor({ timeout: 5_000 });
      assert.equal(await page.evaluate(() => window.lastFailure), 'timeout');
      assert.ok(await page.getByRole('button', { name: 'Try again' }).isVisible());
    });
  } finally { await srv.close(); }
});

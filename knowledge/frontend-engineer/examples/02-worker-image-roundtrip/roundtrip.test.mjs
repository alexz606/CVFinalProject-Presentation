import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { serve } from '../../../_tools/serve.mjs';
import { withBrowser, trackErrors } from '../../../_tools/browser.mjs';
import { OPENCV_PATH } from '../../../_tools/opencv.mjs';

const dir = fileURLToPath(new URL('./public/', import.meta.url));

test('page → bitmap (transferred) → worker opencv.js → PNG Blob → object URL → <img>, old URL revoked', { timeout: 120_000 }, async () => {
  const srv = await serve(dir, { extra: { '/vendor/opencv.js': OPENCV_PATH } });
  try {
    await withBrowser(async (browser) => {
      const page = await browser.newPage();
      const errors = trackErrors(page);
      await page.goto(srv.url);
      await page.evaluate(() => engineReady);
      const r = await page.evaluate(async () => {
        const c = new OffscreenCanvas(320, 200); const g = c.getContext('2d');
        const grad = g.createLinearGradient(0, 0, 320, 0); grad.addColorStop(0, '#706050'); grad.addColorStop(1, '#8a7866');
        g.fillStyle = grad; g.fillRect(0, 0, 320, 200);                       // a low-contrast "faded" photo
        const input = await c.convertToBlob();
        const first = await restore(input);
        const second = await restore(input);
        const firstStillLoads = await fetch(first.url).then(() => true, () => false);
        // pixel check of the result: grayscale and contrast stretched by CLAHE
        const bmp = await createImageBitmap(await (await fetch(second.url)).blob());
        const oc = new OffscreenCanvas(bmp.width, bmp.height); const og = oc.getContext('2d'); og.drawImage(bmp, 0, 0);
        const d = og.getImageData(0, 0, bmp.width, bmp.height).data;
        let min = 255, max = 0, gray = true;
        for (let i = 0; i < d.length; i += 4) { min = Math.min(min, d[i]); max = Math.max(max, d[i]); if (d[i] !== d[i + 1] || d[i] !== d[i + 2]) gray = false; }
        return { first, second, firstStillLoads, min, max, gray };
      });
      assert.equal(r.first.type, 'image/png');
      assert.equal(r.first.w, 320); assert.equal(r.first.h, 200);
      assert.equal(r.first.bitmapAfter, 0, 'the page bitmap was transferred (detached)');
      assert.equal(r.firstStillLoads, false, 'previous object URL revoked');
      assert.ok(r.gray, 'output is grayscale');
      assert.ok(r.max - r.min > 0x8a - 0x70, `CLAHE widened the range (${r.min}..${r.max})`);
      assert.deepEqual(errors.filter((e) => !/Failed to load resource|ERR_FILE_NOT_FOUND/.test(e)), []);
    });
  } finally { await srv.close(); }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { serve } from '../../../_tools/serve.mjs';
import { withBrowser, trackErrors } from '../../../_tools/browser.mjs';

const dir = fileURLToPath(new URL('./public/', import.meta.url));

test('file picker, drag-and-drop, wrong type, corrupt file, oversize downscale', async () => {
  const srv = await serve(dir);
  try {
    await withBrowser(async (browser) => {
      const page = await browser.newPage();
      const errors = trackErrors(page);
      await page.goto(srv.url);
      await page.waitForFunction(() => window.inputReady);
      // Real PNGs made by the browser itself.
      const png = async (w, h) => Buffer.from(await page.evaluate(async ([w, h]) => {
        const c = new OffscreenCanvas(w, h); const g = c.getContext('2d');
        g.fillStyle = '#8b5a2b'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w / 2, h / 2);
        return [...new Uint8Array(await (await c.convertToBlob()).arrayBuffer())];
      }, [w, h]));
      const status = page.getByRole('status');

      // 1. File picker (keyboard reachable: the input is focusable inside the label)
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'file');
      await page.setInputFiles('#file', { name: 'grandma.png', mimeType: 'image/png', buffer: await png(600, 400) });
      await status.filter({ hasText: 'Ready: 600 × 400' }).waitFor();

      // 2. Drag and drop: build a DataTransfer with a File and dispatch the events
      const bytes = [...(await png(300, 500))];
      const dt = await page.evaluateHandle((b) => {
        const d = new DataTransfer(); d.items.add(new File([new Uint8Array(b)], 'dropped.png', { type: 'image/png' })); return d;
      }, bytes);
      await page.dispatchEvent('#drop', 'dragover', { dataTransfer: dt });
      assert.equal(await page.$eval('#drop', (d) => d.classList.contains('over')), true, 'drop zone highlights');
      await page.dispatchEvent('#drop', 'drop', { dataTransfer: dt });
      await status.filter({ hasText: 'Ready: 300 × 500' }).waitFor();
      assert.equal(page.url(), srv.url + '/', 'did not navigate to the dropped file');

      // 3. Wrong type, 4. corrupt image
      await page.setInputFiles('#file', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
      await status.filter({ hasText: '"notes.txt" isn\'t an image' }).waitFor();
      await page.setInputFiles('#file', { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not really a jpeg') });
      await status.filter({ hasText: "This file can't be opened" }).waitFor();

      // 5. Huge image → decoded straight to ≤ 4096 px on the long edge
      await page.setInputFiles('#file', { name: 'scan.png', mimeType: 'image/png', buffer: await png(6000, 3000) });
      await status.filter({ hasText: 'Ready: 4096 × 2048 (reduced from 6000 × 3000)' }).waitFor();
      assert.deepEqual(errors, []);
    });
  } finally { await srv.close(); }
});

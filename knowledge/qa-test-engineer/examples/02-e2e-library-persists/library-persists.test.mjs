// E2E: upload → restore → save → reload → still there → delete → reload → gone. Plus context isolation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { serve } from '../../../_tools/serve.mjs';
import { withBrowser, trackErrors } from '../../../_tools/browser.mjs';

const dir = fileURLToPath(new URL('./public/', import.meta.url));
const store = fileURLToPath(new URL('../../../indexeddb-expert/examples/_lib/scan-store.js', import.meta.url));

test('the scan library survives a reload, deletes stick, and contexts are isolated', async () => {
  const srv = await serve(dir, { extra: { '/store.js': store } });
  try {
    await withBrowser(async (browser) => {
      const context = await browser.newContext();
      const page = await context.newPage();
      const errors = trackErrors(page);
      const ready = async () => page.waitForFunction(() => window.appReady === true);
      const items = page.getByRole('list', { name: 'Library' }).getByRole('listitem');
      await page.goto(srv.url); await ready();
      assert.equal(await items.count(), 0);

      const png = Buffer.from(await page.evaluate(async () => {
        const c = new OffscreenCanvas(400, 300); const g = c.getContext('2d'); g.fillStyle = '#9c7a54'; g.fillRect(0, 0, 400, 300);
        return [...new Uint8Array(await (await c.convertToBlob()).arrayBuffer())];
      }));
      await page.getByLabel('Choose photo').setInputFiles({ name: 'grandpa-1948.png', mimeType: 'image/png', buffer: png });
      await page.getByRole('button', { name: 'Restore' }).click();
      await page.getByRole('status').filter({ hasText: 'Restored.' }).waitFor();
      await page.getByRole('button', { name: 'Save' }).click();
      await page.getByRole('status').filter({ hasText: 'Saved to Library' }).waitFor();
      assert.equal(await items.count(), 1);

      await page.reload(); await ready();
      assert.equal(await items.count(), 1, 'still there after reload');
      assert.match(await items.first().textContent(), /grandpa-1948\.png/);
      assert.ok(await page.getByRole('img', { name: 'grandpa-1948.png' }).evaluate((i) => i.decode().then(() => i.naturalWidth)) === 96, 'thumbnail Blob renders');

      const other = await (await browser.newContext()).newPage();          // a different "profile"
      await other.goto(srv.url); await other.waitForFunction(() => window.appReady === true);
      assert.equal(await other.getByRole('listitem').count(), 0, 'new context starts empty (test isolation)');

      await page.getByRole('button', { name: 'Delete grandpa-1948.png' }).click();
      await items.first().waitFor({ state: 'detached' });
      await page.reload(); await ready();
      assert.equal(await items.count(), 0, 'delete persisted');
      assert.equal(await page.evaluate(() => new Promise((r) => { const q = indexedDB.open('photo-restorer'); q.onsuccess = () => { const c = q.result.transaction('images').objectStore('images').count(); c.onsuccess = () => r(c.result); }; })), 0, 'no orphan image Blobs left');
      assert.deepEqual(errors, []);
    });
  } finally { await srv.close(); }
});

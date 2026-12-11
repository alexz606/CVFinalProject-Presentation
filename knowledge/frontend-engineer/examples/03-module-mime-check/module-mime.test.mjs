import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve } from '../../../_tools/serve.mjs';
import { withBrowser } from '../../../_tools/browser.mjs';

const dir = fileURLToPath(new URL('./public/', import.meta.url));
const outText = (page) => page.waitForTimeout(500).then(() => page.textContent('#out'));

test('ES modules: text/javascript works; text/plain is refused; file:// does not run them', async () => {
  await withBrowser(async (browser) => {
    const good = await serve(dir);                                         // .js → text/javascript
    const bad = await serve(dir, { mime: { '.js': 'text/plain' } });       // a misconfigured host
    try {
      const page = await browser.newPage();
      const msgs = []; page.on('console', (m) => msgs.push(m.text()));
      await page.goto(good.url);
      assert.equal(await outText(page), 'modules loaded');

      await page.goto(bad.url);
      assert.equal(await outText(page), 'not started');
      assert.ok(msgs.some((m) => /MIME type/.test(m)), 'strict MIME type checking error logged');

      await page.goto(pathToFileURL(dir + 'index.html').href);
      assert.equal(await outText(page), 'not started', 'file:// is not a substitute for a server');
    } finally { await good.close(); await bad.close(); }
  });
});

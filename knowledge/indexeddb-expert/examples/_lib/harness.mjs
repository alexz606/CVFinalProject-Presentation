// Serves examples/_lib and opens pages on one origin in headless Chromium.
import { fileURLToPath } from 'node:url';
import { serve } from '../../../_tools/serve.mjs';
import { withBrowser, trackErrors } from '../../../_tools/browser.mjs';

export async function withStorePages(fn) {
  const srv = await serve(fileURLToPath(new URL('./', import.meta.url)));
  try {
    return await withBrowser(async (browser) => {
      const context = await browser.newContext();          // fresh, empty origin storage
      const open = async () => {
        const page = await context.newPage();
        const errors = trackErrors(page);
        await page.goto(srv.url + '/page.html');
        await page.waitForFunction(() => window.storeReady === true);
        return { page, errors };
      };
      return await fn({ open, context, url: srv.url });
    });
  } finally { await srv.close(); }
}

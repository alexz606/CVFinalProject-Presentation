import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { serve } from '../../../_tools/serve.mjs';
import { withBrowser, trackErrors } from '../../../_tools/browser.mjs';

const dir = fileURLToPath(new URL('./public/', import.meta.url));

test('transfer detaches, page stays responsive, terminate() rescues a stuck job', async () => {
  const srv = await serve(dir);
  try {
    await withBrowser(async (browser) => {
      const page = await browser.newPage();
      const errors = trackErrors(page);
      await page.goto(srv.url);

      const t = await page.evaluate(async () => {
        const px = new Uint8ClampedArray(4 * 1000 * 1000).fill(10);   // a 1000x1000 RGBA frame
        const r = await client.run({ type: 'invert', buffer: px.buffer }, [px.buffer]);
        return { senderAfter: px.buffer.byteLength, received: r.received, first: new Uint8ClampedArray(r.buffer)[0] };
      });
      assert.equal(t.senderAfter, 0, 'sender buffer detached by transfer');
      assert.equal(t.received, 4_000_000);
      assert.equal(t.first, 245);

      const ticks = await page.evaluate(async () => {
        let n = 0; const iv = setInterval(() => n++, 50);
        await client.run({ type: 'busy', ms: 1500 });
        clearInterval(iv); return n;
      });
      assert.ok(ticks >= 20, `main thread kept ticking during worker work (ticks=${ticks})`);

      const s = await page.evaluate(async () => {
        const out = {};
        try { await client.run({ type: 'hang' }, [], 500); out.hang = 'resolved?!'; }
        catch (e) { out.hang = e.message; }
        out.restarts = client.restarts;
        const r = await client.run({ type: 'busy', ms: 1 });
        out.after = r.type;
        return out;
      });
      assert.match(s.hang, /timed out after 500 ms/);
      assert.equal(s.restarts, 1);
      assert.equal(s.after, 'result', 'fresh worker serves the next job');
      assert.deepEqual(errors, []);
    });
  } finally { await srv.close(); }
});

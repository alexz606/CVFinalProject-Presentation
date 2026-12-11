// Proves, in real Chromium: instantiateStreaming needs Content-Type: application/wasm;
// a wrong type rejects with TypeError; the arrayBuffer() fallback works with any type.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { serve } from '../../../_tools/serve.mjs';
import { withBrowser } from '../../../_tools/browser.mjs';
import { wasmBytes } from '../01-module-memory-basics/tiny-wasm.mjs';
import { loaderSource } from './load-wasm.mjs';

test('application/wasm streams; wrong MIME → TypeError; fallback still loads', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'wasm-mime-'));
  await fs.writeFile(path.join(dir, 'good.wasm'), wasmBytes);
  await fs.writeFile(path.join(dir, 'bad.bin'), wasmBytes);  // same bytes, served as octet-stream
  await fs.writeFile(path.join(dir, 'index.html'), `<!doctype html><script>${loaderSource}</script>`);
  const srv = await serve(dir, { mime: { '.bin': 'application/octet-stream' } });
  try {
    await withBrowser(async (browser) => {
      const page = await browser.newPage();
      await page.goto(srv.url);
      const r = await page.evaluate(async () => {
        const out = {};
        out.contentType = (await fetch('/good.wasm')).headers.get('content-type');
        const good = await WebAssembly.instantiateStreaming(fetch('/good.wasm'));
        out.good = good.instance.exports.add(20, 22);
        try { await WebAssembly.instantiateStreaming(fetch('/bad.bin')); out.bad = 'loaded?!'; }
        catch (e) { out.bad = e.constructor.name; out.badMsg = e.message; }
        const viaHelper = await loadWasm('/bad.bin');          // helper falls back to arrayBuffer()
        out.fallback = viaHelper.instance.exports.add(1, 2);
        out.fallbackUsed = viaHelper.usedFallback;
        return out;
      });
      assert.equal(r.contentType, 'application/wasm');
      assert.equal(r.good, 42);
      assert.equal(r.bad, 'TypeError', r.badMsg);
      assert.match(r.badMsg, /MIME/i);
      assert.equal(r.fallback, 3);
      assert.equal(r.fallbackUsed, true);
    });
  } finally { await srv.close(); await fs.rm(dir, { recursive: true }); }
});

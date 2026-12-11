import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { auditDir } from './audit-egress.mjs';
import { serve } from '../../../_tools/serve.mjs';
import { withBrowser } from '../../../_tools/browser.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const knowledge = here('../../../');

test('static audit: every example app in the knowledge base is clean', () => {
  const apps = [
    'frontend-engineer/examples/01-image-input/public', 'frontend-engineer/examples/02-worker-image-roundtrip/public',
    'qa-test-engineer/examples/02-e2e-library-persists/public',
    'ux-designer-apple-hig/examples/03-camera-permission-flow/public', 'ui-designer-apple-liquid-glass/examples/02-glass-toolbar-css/public',
    'indexeddb-expert/examples/_lib',
  ];
  for (const a of apps) assert.deepEqual(auditDir(knowledge + a), [], a);
  // The CSP example sends to tracker.example ON PURPOSE (to prove CSP blocks it): the scanner must still flag it.
  const probe = auditDir(knowledge + 'privacy-security-reviewer/examples/01-csp-page-and-worker/public');
  assert.deepEqual(probe.map((x) => `${x.file}:${x.rule}`).sort(), ['js/cv-worker.js:external-request', 'js/main.js:external-request']);
});

test('static audit catches every kind of leak in a deliberately leaky app', () => {
  const f = auditDir(here('./fixtures/leaky-app'));
  const got = f.map((x) => `${x.file}:${x.line}:${x.rule}`);
  assert.deepEqual(got.sort(), [
    'index.html:2:external-load', 'index.html:3:analytics', 'index.html:3:external-load',
    'js/main.js:1:external-import', 'js/main.js:3:external-request', 'js/main.js:4:beacon', 'js/main.js:5:secret',
  ].sort());
});

test('runtime audit: a full upload → restore → save flow makes only same-origin requests', async () => {
  const srv = await serve(knowledge + 'qa-test-engineer/examples/02-e2e-library-persists/public',
    { extra: { '/store.js': knowledge + 'indexeddb-expert/examples/_lib/scan-store.js' } });
  try {
    await withBrowser(async (browser) => {
      const page = await browser.newPage();
      const origins = new Set();
      page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http')) origins.add(u.origin); });
      await page.goto(srv.url); await page.waitForFunction(() => window.appReady === true);
      const png = Buffer.from(await page.evaluate(async () => { const c = new OffscreenCanvas(50, 50); c.getContext('2d').fillRect(0, 0, 50, 50); return [...new Uint8Array(await (await c.convertToBlob()).arrayBuffer())]; }));
      await page.getByLabel('Choose photo').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: png });
      await page.getByRole('button', { name: 'Restore' }).click();
      await page.getByRole('status').filter({ hasText: 'Restored.' }).waitFor();
      await page.getByRole('button', { name: 'Save' }).click();
      await page.getByRole('status').filter({ hasText: 'Saved to Library' }).waitFor();
      assert.deepEqual([...origins], [srv.url], 'every request went to our own origin');
    });
  } finally { await srv.close(); }
});

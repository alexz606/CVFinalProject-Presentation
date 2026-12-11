import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { serve } from '../../../_tools/serve.mjs';
import { withBrowser, trackErrors } from '../../../_tools/browser.mjs';

const dir = fileURLToPath(new URL('./public/', import.meta.url));
// Chromium's fake camera + auto-accepted permission prompt.
const FAKE_CAMERA = { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] };

test('grant path: no prompt on load → one-button pre-prompt → capture → every track stopped', async () => {
  const srv = await serve(dir);
  try {
    await withBrowser(async (browser) => {
      const page = await browser.newPage();
      const errors = trackErrors(page);
      let gumCalls = 0;
      await page.exposeFunction('countGum', () => gumCalls++);
      await page.addInitScript(() => {
        const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = (c) => { window.countGum(); return real(c); };
      });
      await page.goto(srv.url);
      await page.waitForTimeout(300);
      assert.equal(gumCalls, 0, 'nothing asks for the camera on launch');

      await page.getByRole('button', { name: 'Take photo' }).click();
      const dialog = page.getByRole('dialog', { name: 'Take a photo of a print' });
      assert.ok(await dialog.isVisible());
      assert.deepEqual(await dialog.getByRole('button').allTextContents(), ['Continue'], 'exactly one button, not "Allow"');
      assert.equal(gumCalls, 0, 'system prompt only after Continue');

      await dialog.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('button', { name: 'Capture' }).waitFor();
      assert.deepEqual(await page.evaluate(() => trackStates()), ['live']);
      await page.getByRole('button', { name: 'Capture' }).click();
      await page.getByText('Photo captured.').waitFor();
      const r = await page.evaluate(() => ({ cap: window.captured, states: window.lastTracks.map((t) => t.readyState) }));
      assert.ok(r.cap.w > 0 && r.cap.h > 0, `captured ${r.cap.w}x${r.cap.h}`);
      assert.deepEqual(r.states, ['ended'], 'camera released (light off)');

      await page.getByRole('button', { name: 'Take photo' }).click();     // second time: no pre-prompt
      await page.getByRole('button', { name: 'Capture' }).waitFor();
      assert.equal(await dialog.isVisible(), false);
      await page.getByRole('button', { name: 'Cancel' }).click();
      assert.deepEqual(await page.evaluate(() => window.lastTracks.map((t) => t.readyState)), ['ended'], 'Cancel also stops tracks');
      assert.equal(gumCalls, 2);
      assert.deepEqual(errors, []);
    }, FAKE_CAMERA);
  } finally { await srv.close(); }
});

for (const [name, expectText, takeHidden] of [
  ['NotAllowedError', "Camera access is off for this site", false],
  ['NotFoundError', 'No camera was found', true],
  ['NotReadableError', 'being used by another app', false],
]) {
  test(`${name} → specific, actionable message and an Upload fallback (simulated rejection)`, async () => {
    const srv = await serve(dir);
    try {
      await withBrowser(async (browser) => {
        const page = await browser.newPage();
        await page.addInitScript((n) => {
          localStorage.setItem('camera-explained', '1');
          navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('simulated', n));
        }, name);
        await page.goto(srv.url);
        await page.getByRole('button', { name: 'Take photo' }).click();
        await page.getByRole('status').filter({ hasText: expectText }).waitFor();
        assert.equal(await page.evaluate(() => document.activeElement.id), 'upload', 'focus on the way forward');
        assert.equal(await page.locator('#take').isHidden(), takeHidden);
      });
    } finally { await srv.close(); }
  });
}

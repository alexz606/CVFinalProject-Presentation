import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { serve } from '../../../_tools/serve.mjs';
import { withBrowser, trackErrors } from '../../../_tools/browser.mjs';
import { contrast } from '../01-tokens-contrast/contrast.mjs';

const dir = fileURLToPath(new URL('./public/', import.meta.url));
const SHOTS = process.env.SAVE_SCREENSHOTS ? fileURLToPath(new URL('./', import.meta.url)) : null;

async function inspect(page) {
  return page.evaluate(() => {
    const bar = getComputedStyle(document.querySelector('.toolbar'));
    const btns = [...document.querySelectorAll('.toolbar .btn, .prominent')].map((b) => b.getBoundingClientRect());
    const label = getComputedStyle(document.querySelector('.toolbar h1')).color;
    const p = getComputedStyle(document.querySelector('.prominent'));
    return {
      backdrop: bar.backdropFilter, background: bar.backgroundColor, label,
      minW: Math.min(...btns.map((r) => r.width)), minH: Math.min(...btns.map((r) => r.height)),
      transition: getComputedStyle(document.querySelector('.btn')).transitionDuration,
      prominent: [p.color, p.backgroundColor], fontSize: getComputedStyle(document.body).fontSize,
      unlabeled: [...document.querySelectorAll('button')].filter((b) => !(b.getAttribute('aria-label') || b.textContent.trim())).length,
    };
  });
}
const rgb = (s) => { const [r, g, b] = s.match(/[\d.]+/g).map(Number); return { r, g, b, a: 1 }; };

test('glass toolbar: light, dark, reduced transparency, reduced motion', async () => {
  const srv = await serve(dir);
  try {
    await withBrowser(async (browser) => {
      const page = await browser.newPage({ viewport: { width: 390, height: 300 }, deviceScaleFactor: SHOTS ? 2 : 1 });
      const errors = trackErrors(page);
      await page.goto(srv.url);

      const light = await inspect(page);
      assert.match(light.backdrop, /blur\(20px\)/);
      assert.equal(light.background, 'rgba(255, 255, 255, 0.72)');
      assert.equal(light.label, 'rgb(29, 29, 31)');
      assert.ok(light.minW >= 44 && light.minH >= 44, `hit targets ${light.minW}x${light.minH}`);
      assert.equal(light.fontSize, '17px');
      assert.equal(light.transition, '0.15s');
      assert.equal(light.unlabeled, 0, 'every icon button has an accessible name');
      assert.ok(contrast(rgb(light.prominent[0]), rgb(light.prominent[1])) >= 4.5);
      if (SHOTS) await page.screenshot({ path: SHOTS + 'light.png' });

      await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
      const dark = await inspect(page);
      assert.equal(dark.background, 'rgba(28, 28, 30, 0.72)');
      assert.equal(dark.label, 'rgb(245, 245, 247)');
      assert.equal(dark.transition, '0s', 'Reduce Motion removes the transition');
      if (SHOTS) await page.screenshot({ path: SHOTS + 'dark.png' });

      // Reduce Transparency: Playwright has no option for it, so use the Chrome DevTools Protocol.
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setEmulatedMedia', { features: [
        { name: 'prefers-reduced-transparency', value: 'reduce' }, { name: 'prefers-color-scheme', value: 'dark' }] });
      const solid = await inspect(page);
      assert.equal(solid.backdrop, 'none');
      assert.equal(solid.background, 'rgb(44, 44, 46)', 'opaque surface-solid');
      assert.ok(contrast(rgb(solid.label), rgb(solid.background)) >= 4.5);
      assert.deepEqual(errors, []);
    });
  } finally { await srv.close(); }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { serve } from '../../../_tools/serve.mjs';
import { withBrowser, trackErrors } from '../../../_tools/browser.mjs';

const dir = fileURLToPath(new URL('./public/', import.meta.url));

async function run(fn) {
  const srv = await serve(dir);
  try { await withBrowser(async (b) => { const page = await b.newPage(); const errors = trackErrors(page); await fn(page, srv.url); assert.deepEqual(errors, []); }); }
  finally { await srv.close(); }
}

test('keyboard-only restore: determinate progress, announced steps, focus handled', async () => {
  await run(async (page, url) => {
    await page.goto(url);
    await page.keyboard.press('Tab');                                  // focus Restore
    assert.equal(await page.evaluate(() => document.activeElement.id), 'restore');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'cancel', 'focus moves to Cancel');
    const status = page.getByRole('status');
    await status.filter({ hasText: 'Step 2 of 4 · Removing scratches' }).waitFor();
    assert.ok(await page.$eval('#bar', (b) => b.hasAttribute('value')), 'determinate once steps are known');
    await status.filter({ hasText: 'Restored.' }).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'restore', 'focus returns to the start button');
    assert.equal(await page.getByRole('progressbar').count(), 0, 'progress UI removed when done');
  });
});

test('Cancel by keyboard stops the work and says nothing was lost', async () => {
  await run(async (page, url) => {
    await page.goto(url + '/?stallAfter=2');
    await page.getByRole('button', { name: 'Restore' }).press('Enter');
    await page.getByRole('status').filter({ hasText: 'Step 2 of 4' }).waitFor();
    await page.keyboard.press('Enter');                                // focus is already on Cancel
    await page.getByRole('status').filter({ hasText: 'Your original photo is unchanged' }).waitFor();
    assert.equal(await page.evaluate(() => worker), null, 'worker terminated');
  });
});

test('a stalled stage shows "taking longer" with Keep waiting / Cancel (no frozen bar)', async () => {
  await run(async (page, url) => {
    await page.goto(url + '/?stallAfter=2&stallMs=600');
    await page.getByRole('button', { name: 'Restore' }).click();
    await page.getByText('This is taking longer than usual.').waitFor({ timeout: 3000 });
    assert.ok(await page.getByRole('button', { name: 'Keep waiting' }).isVisible());
    assert.ok(await page.getByRole('button', { name: 'Cancel' }).isVisible());
  });
});

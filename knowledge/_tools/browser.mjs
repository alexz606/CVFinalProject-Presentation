// Headless Chromium helper for the runnable browser examples (uses the preinstalled `playwright`).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

export async function withBrowser(fn, launchOptions = {}) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch(launchOptions);
  try { return await fn(browser); } finally { await browser.close(); }
}

// Collect console errors so a test can assert there were none.
export function trackErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

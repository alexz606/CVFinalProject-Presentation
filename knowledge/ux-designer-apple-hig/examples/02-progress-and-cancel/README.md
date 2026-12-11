# Example 02: accessible progress with Cancel and stall handling

**What good looks like** (`../../docs/02-progress-loading-launching.md`, `../../docs/06-accessibility-for-flows.md`)
- The bar starts **indeterminate** (no `value`) and becomes **determinate** at the first stage message. It stays a bar; it never turns into a spinner.
- Specific text, "Step 2 of 4 · Removing scratches", in one polite live region (`role="status"`). Never just "Loading".
- **Cancel** is focused as soon as work starts and works by keyboard. It terminates the worker and says the original is unchanged.
- If no progress arrives for a while: "This is taking longer than usual." [Keep waiting] [Cancel]. A frozen bar never looks like a frozen app.
- Focus returns to Restore at the end.

Files: `public/index.html`, `public/worker.js` (4 fake stages; `?stallAfter=n` simulates a stuck stage; `?stallMs=` shortens the 15 s stall timer for the test), `progress.test.mjs` (3 tests, headless Chromium, keyboard only where it matters).

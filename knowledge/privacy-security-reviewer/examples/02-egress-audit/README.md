# Example 02: egress audit (nothing leaves the device)

**What good looks like** (`../../docs/03-privacy-by-design.md`)
- A **static** scan of the app source on every PR: third-party `<script>`/`<link>`/`<img>`, `import` from URLs, cross-origin `fetch`/`importScripts`/`WebSocket`, `sendBeacon`, analytics names, API-key-shaped strings. Plain `<a href>` links are allowed, because they send nothing by themselves.
- A **runtime** check: record every request during a real user flow and assert that all of them are same-origin.
- Defence in depth: the CSP `connect-src 'self'` (example 01) blocks what the scan might miss.

Files: `audit-egress.mjs` (CLI: `node audit-egress.mjs public/`, exit 1 on findings), `fixtures/leaky-app/` (one of each leak), `egress.test.mjs`.

The tests prove: all the example apps in this knowledge base are clean; the leaky fixture yields exactly the 7 expected findings (and the same-origin `fetch` and the plain link are not flagged); a full upload → restore → save flow in Chromium requests only its own origin.

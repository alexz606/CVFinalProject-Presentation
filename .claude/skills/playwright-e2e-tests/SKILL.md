---
name: playwright-e2e-tests
description: "End-to-end tests with Playwright in Chromium: upload → restore → save → reload → library still there; camera via fake device; cancel; delete. Use when a user-visible flow changes."
metadata:
  roster-id: G2
  owner: qa-test-engineer
  shared-by: [frontend-engineer]
---
# Playwright end-to-end tests

- Serve `public/` with a static server. Chromium with `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream` for camera tests. Run with `--trace off` unless debugging.
- Core specs: upload a fixture → wait for `ready` → Restore → assert a result image + library tile; **reload the page** → the tile still exists (IndexedDB persistence); delete → gone after reload.
- Cancel: start a ×4 job → Cancel → the UI is responsive and a new job works.
- Read IndexedDB in tests via `page.evaluate` (count records in `scans`).
- Screenshots for visual review at deviceScaleFactor 2.

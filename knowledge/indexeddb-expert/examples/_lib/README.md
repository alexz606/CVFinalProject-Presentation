# Shared code for the IndexedDB examples

- `scan-store.js`: the app's storage module in miniature (schema v2 with a fall-through migration, an atomic `saveScan`, `listScans` newest-first, `onversionchange → close`). This is the pattern to copy.
- `page.html`: loads it as an ES module on a real origin.
- `harness.mjs`: serves this folder and opens pages on one origin in headless Chromium (fresh storage per test).

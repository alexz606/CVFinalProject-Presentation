---
name: cross-browser-lighthouse
description: "Check Chrome, Firefox and Safari behaviour and run Lighthouse (performance, accessibility, best practices) against the deployed site. Use before a production release."
metadata:
  roster-id: G4
  owner: qa-test-engineer
  shared-by: [netlify-deploy-engineer, ux-designer-apple-hig]
---
# Cross-browser & Lighthouse

- Browsers: Chrome (primary), Firefox, Safari (iOS + macOS). Check: engine loads in the worker, OffscreenCanvas, `convertToBlob`, `backdrop-filter`, IndexedDB Blobs, camera.
- Lighthouse on the production URL (mobile + desktop): Accessibility ≥ 95, Best Practices ≥ 95. Performance: the app shell is interactive quickly; the engine loads in the background.
- Record the results and browser versions in `docs/qa/release-<date>.md`.

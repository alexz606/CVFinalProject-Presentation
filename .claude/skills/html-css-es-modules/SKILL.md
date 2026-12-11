---
name: html-css-es-modules
description: "Build the static app with semantic HTML, modern CSS (grid, custom properties, backdrop-filter fallbacks) and vanilla JavaScript ES modules, with no framework and no server. Use for any UI code."
metadata:
  roster-id: F1
  owner: frontend-engineer
  shared-by: [ui-designer-apple-liquid-glass, technical-writer]
---
# HTML / CSS / ES modules

Layout (publish dir `public/`):
```
public/index.html  css/tokens.css  css/app.css
js/main.js  js/ui/*.js  js/storage.js  js/worker-client.js  js/cv-worker.js (classic worker)
vendor/opencv-4.13.0.js  _headers
```
- `<script type="module" src="/js/main.js">`. No inline scripts (CSP). No external CDNs.
- CSS uses only tokens from `tokens.css`, plus `@supports (backdrop-filter: blur(1px))` and fallbacks.
- Small modules with one responsibility. UI talks to `worker-client.js` and `storage.js` only through their contracts.
- No framework or build step unless the orchestrator approves one. Keep it deployable as plain files.

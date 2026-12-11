---
name: csp-permissions-policy
description: "Lock down the site with Content-Security-Policy and Permissions-Policy: strict same-origin page CSP, a separate worker CSP allowing the eval opencv.js needs, blob: images, camera only for self. Use when adding scripts, workers, assets or headers."
metadata:
  roster-id: H4
  owner: privacy-security-reviewer
  shared-by: [netlify-deploy-engineer, frontend-engineer]
---
# CSP & Permissions-Policy

Verified: opencv.js (Embind) calls `new Function(...)`, so the context that runs it needs `'unsafe-eval'`.
Keep it out of the page: only the worker script gets it. A worker's CSP comes from the worker script's own response headers.

`public/_headers` (paths must not overlap, or Netlify may merge two CSP values; check with curl [verify]):
```
/
  Content-Security-Policy: default-src 'self'; script-src 'self'; worker-src 'self'; img-src 'self' blob: data:; media-src 'self' blob: mediastream:; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
  Permissions-Policy: camera=(self), microphone=(), geolocation=()
/*.html
  (same two headers as `/`)
/js/cv-worker.js
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self'
```
- No inline scripts/styles, no third-party origins. `connect-src 'self'` blocks accidental uploads.
- Verify: the page loads with no CSP violations in the Console; the worker posts `ready`; `curl -sI` shows exactly **one** CSP header per URL.

# Example 01: the CSP pair (page + worker) and Permissions-Policy, proven in Chromium

**What good looks like** (`../../docs/01-csp-page-and-worker.md`, `../../docs/02-permissions-policy-and-other-headers.md`)
- The page CSP has **no** `unsafe-eval` and no inline code. `connect-src 'self'` means a photo can't be sent anywhere.
- The worker gets its **own** CSP from its own response; this is the only place `'unsafe-eval'` exists, because opencv.js needs it.
- `Permissions-Policy: camera=(self)`.

How it is tested: the server applies the **real recommended `_headers`** (`knowledge/netlify-deploy-engineer/examples/01-headers-validate/site/public/_headers`) through **Netlify's own parser** (`_tools/netlify-headers.mjs`), and serves the real opencv.js 4.12.

`csp.test.mjs` (headless Chromium, fake camera) proves:
1. Recommended headers: on the page, `eval` → `EvalError`, inline script blocked, cross-origin `fetch` → `TypeError` with a `connect-src` violation, camera granted. In the worker, opencv.js initialises, `cv.Mat` works, and cross-origin `fetch` is blocked too.
2. Same headers but the worker CSP lacks `'unsafe-eval'`: the worker dies with `EvalError: Evaluating a string as JavaScript violates the following Content Security Policy directive…`.
3. `camera=()`: `getUserMedia` → `NotAllowedError`, even though a (fake) camera is available.

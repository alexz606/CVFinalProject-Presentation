# Content-Security-Policy for the page and the worker

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy, https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src
> **Read from:** https://github.com/mdn/content/blob/main/files/en-us/web/http/reference/headers/content-security-policy/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/http/reference/headers/content-security-policy/script-src/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- **CSP in workers:** "Workers are in general *not* governed by the content security policy of the document (or parent worker) that created them. To specify a content security policy for the worker, set a `Content-Security-Policy` response header for the request which requested the worker script itself."
- `worker-src`: "Specifies valid sources for `Worker`, `SharedWorker`, or `ServiceWorker` scripts."
- `'unsafe-eval'`: "If a page has a CSP header and `'unsafe-eval'` isn't specified with the `script-src` directive, the following methods are blocked and won't have any effect: `eval()`, `Function()`, …"
- `'wasm-unsafe-eval'`: "If a page has a CSP header and `'wasm-unsafe-eval'` isn't specified in the `script-src` directive, WebAssembly is blocked from loading and executing on the page." "The `'wasm-unsafe-eval'` source expression is more specific than `'unsafe-eval'` which permits both compilation (and instantiation) of WebAssembly and, for example, the use of the `eval` operation in JavaScript."

## Why the worker needs `'unsafe-eval'` (*Note (ours)*, verified)
opencv.js (4.12 and 5.0 builds) contains Embind code that builds functions with `new Function(...)`. Under `script-src 'self' 'wasm-unsafe-eval'` alone, the Wasm compiles but initialization fails at the first `new Function`. `../examples/01-csp-page-and-worker/` proves both halves in Chromium:
- worker CSP **without** `'unsafe-eval'` → the worker dies with "Uncaught EvalError: Evaluating a string as JavaScript violates the following Content Security Policy directive because 'unsafe-eval' is not an allowed source of script: script-src 'self' 'wasm-unsafe-eval'" (Chromium, measured);
- worker CSP **with** `'unsafe-eval'` → ready, and `cv.Mat` works.

## The policy pair (*Note (ours)*)
| Response | CSP |
|---|---|
| `/`, `/index.html` | `default-src 'self'; img-src 'self' blob: data:; style-src 'self'; script-src 'self'; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'` |
| `/js/cv-worker.js` | `default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self'` |

- The page never gets `'unsafe-eval'`. The eval surface is confined to a worker that has no DOM, receives only pixels, and can only reach `'self'`.
- `connect-src 'self'` on both: even a compromised script cannot send a photo to another origin with `fetch`/XHR/WebSocket (proven in the example).
- No inline scripts or styles in `index.html`, or the page CSP blocks them. Use `/js/main.js` and `/css/app.css`.

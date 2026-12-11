# The _headers file: syntax and merge rules (from Netlify's parser)

> **Source (official):** @netlify/headers-parser 10.1.1, README and lib/line_parser.js, lib/merge.js
> **Read from:** https://github.com/netlify/build/tree/main/packages/headers-parser (npm tarball `@netlify/headers-parser@10.1.1`)
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Syntax rules (from `line_parser.js`, paraphrased exactly from the code)
- Lines are trimmed. Empty lines and lines starting with `#` are ignored.
- A line starting with `/` is a **path** line.
- Any other line containing `:` is a `Name: value` header for the **most recent path**. Indentation is optional; it's only for readability.
- Errors: "Path should come before header", "Missing header name", "Missing header value".
- The same header twice under one path: "it is concatenated as a comma-separated list string" (the `values[name] + ', ' + value` code).

## Merge rules (comment in `merge.js`, verbatim)
"If the same path and header is specified both in `netlify.toml` and `_headers`, the one in `netlify.toml` is used (i.e. overrides, does not concatenate)."
→ Keep headers in **one** place: `public/_headers`. Leave `netlify.toml` with no `[[headers]]`.

## Our `_headers`
The full file is `../examples/01-headers-validate/site/public/_headers`, and Netlify's parser validates it in that example. Design choices:
- `/*` carries only headers that are safe everywhere (`nosniff`, `Referrer-Policy`, `Permissions-Policy`).
- **The page CSP goes only on `/` and `/index.html`**, and **the worker CSP only on `/js/cv-worker.js`**. A CSP only matters on documents and worker scripts (MDN: a worker's CSP comes from the worker script's own response). Putting a CSP on `/*` would overlap the worker's rule. If Netlify then combined them [verify], both policies would apply and `'unsafe-eval'` would be blocked in the worker, breaking opencv.js. Keeping them on disjoint paths avoids the question.
- `/js/*` and `/css/*` revalidate (`no-cache`). `/vendor/*` is `immutable`, because every file there has its version in its name.
- Verify on every draft deploy: `curl -sI <draft-url>/js/cv-worker.js` must show exactly one CSP, the worker one.

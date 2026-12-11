# Caching and MIME types for opencv.js and Wasm

> **Source (official):** MDN Cache-Control https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control, MDN X-Content-Type-Options https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Content-Type-Options, MDN Common MIME types https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/MIME_types/Common_types
> **Read from:** https://github.com/mdn/content/blob/main/files/en-us/web/http/reference/headers/cache-control/index.md, …/x-content-type-options/index.md, …/web/http/guides/mime_types/common_types/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim (Cache-Control)
- `immutable`: "The `immutable` response directive indicates that the response will not be updated while it's fresh." `Cache-Control: public, max-age=604800, immutable`
- "A modern best practice for static resources is to include version/hashes in their URLs, while never modifying the resources — but instead, when necessary, *updating* the resources with newer versions that have new version-numbers/hashes, so that their URLs are different. That's called the **cache-busting** pattern."
- "You can add a long `max-age` value and `immutable` because the content will never change." `# /assets/*  Cache-Control: max-age=31536000, immutable`
- "Use a `no-cache` to make sure that the HTML response itself is not cached. `no-cache` could cause revalidation, and the client will correctly receive a new version of the HTML response and static assets."
- `no-cache`: "the response can be stored in caches, but the response must be validated with the origin server before each reuse."

## Verbatim (X-Content-Type-Options)
- "The `nosniff` directive has two effects depending on the context: **Request blocking**: For requests with a destination of "script" or "style", the browser blocks the response if the MIME type doesn't match an expected type."

## Rules for this site (*Note (ours)*)
| Path | Cache-Control | Why |
|---|---|---|
| `/vendor/opencv-4.12.0.js` (~10.9 MB, Wasm inlined) | `public, max-age=31536000, immutable` | the version is in the name; a new version gets a new URL |
| `/index.html`, `/js/*`, `/css/*` | `no-cache` | names don't change, so always revalidate (cheap 304s) |
| `*.wasm` (only for a split custom build) | immutable **and** `Content-Type: application/wasm` | streaming compile needs it (`knowledge/webassembly-expert/docs/03-…`) |

- **Never** put `immutable` on a file whose name doesn't change (e.g. `/vendor/opencv.js`). Users would keep the old engine until they clear site data.
- `.js` must be served as `text/javascript`. With `nosniff` a wrong type is **blocked**, not guessed (module scripts are refused anyway; see `knowledge/frontend-engineer/examples/03-module-mime-check/`).
- Netlify compresses text responses (gzip/brotli) automatically [verify]. The 10.9 MB opencv.js transfers at roughly a third of that [verify with `curl -sI -H 'Accept-Encoding: br'`].
- Check after each deploy: `curl -sI https://<site>/vendor/opencv-4.12.0.js | grep -iE 'cache-control|content-type|content-encoding'`.

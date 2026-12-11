# Permissions-Policy, nosniff, Referrer-Policy and secure contexts

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy, https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Content-Type-Options, https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts
> **Read from:** https://github.com/mdn/content/blob/main/files/en-us/web/http/reference/headers/permissions-policy/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/http/reference/headers/x-content-type-options/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/security/defenses/secure_contexts/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- Syntax: `Permissions-Policy: <directive>=<allowlist>`. Allowlist values include `*`, `()` (empty allowlist), `self`, `src` and origins; "The values `*` and `()` may only be used on their own."
- "By specifying `()` for the origin list, the specified features will be disabled for all browsing contexts (this includes all `<iframe>`s), regardless of their origin."
- `X-Content-Type-Options`: "indicates that the MIME types advertised in the `Content-Type` headers should be respected and not changed." With `nosniff`, for script and style requests "the browser blocks the response if the MIME type doesn't match an expected type".
- Secure contexts: "Documents are secure contexts when their resources are delivered over an HTTPS connection, or are delivered from a loopback (local) address." The table lists `http://localhost` as "✅ Secure (`localhost` URL)".

## For this site (*Note (ours)*)
- `Permissions-Policy: camera=(self), microphone=(), geolocation=()`: only our own pages may ask for the camera; nothing may ask for the microphone or location.
- `Referrer-Policy: no-referrer`: the app links out only to docs, and even then it sends no URL.
- getUserMedia and service workers need a secure context. Netlify serves HTTPS; local dev uses `localhost`/`127.0.0.1`. The example server binds `127.0.0.1` for this reason.
- Proven in `../examples/01-csp-page-and-worker/`: with `camera=()` on the page, `getUserMedia` is rejected with `NotAllowedError` even when the fake camera would allow it; with `camera=(self)` it works.

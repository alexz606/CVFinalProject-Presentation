# Cross-origin isolation (only for threaded Wasm)

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/web/api/window/crossoriginisolated/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- "A document will be cross-origin isolated if it is returned with an HTTP response that includes the headers: `Cross-Origin-Opener-Policy` header with the directive `same-origin`; `Cross-Origin-Embedder-Policy` header with the directive `require-corp` or `credentialless`."
- "Cross-origin isolated documents operate with fewer restrictions when using the following APIs: `SharedArrayBuffer` can be created and sent via a `Window.postMessage()` …; `Performance.now()` offers better precision; `Performance.measureUserAgentSpecificMemory()` can be called."

## Decision for this project (*Note (ours)*)
- The prebuilt opencv.js has **no pthreads**, so it needs no `SharedArrayBuffer` and **no COOP/COEP**. Do not add these headers "just in case": COEP blocks any cross-origin resource without CORP/CORS, and they are not needed.
- Only if a `--threads` build is adopted: set both headers on the HTML (in Netlify `_headers`) and check `self.crossOriginIsolated === true` at runtime. If it is false, fall back to the single-threaded file.

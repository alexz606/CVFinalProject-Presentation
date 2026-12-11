# Example 02: streaming instantiation and the application/wasm MIME type

**What good looks like**
- Load with `WebAssembly.instantiateStreaming(fetch(url))`, the fastest path (`../../docs/03-streaming-instantiation-and-mime.md`).
- The server sends `Content-Type: application/wasm`. On Netlify, set it in `_headers` if needed.
- Fall back to `arrayBuffer()` + `instantiate()` only on `TypeError` (the MIME/response problem). Re-throw `CompileError`/`LinkError`, because those are real bugs.

Files: `load-wasm.mjs` (the loader), `streaming-and-mime.test.mjs` (proof in headless Chromium, using the tiny module from example 01 served by `_tools/serve.mjs`).

The test proves: `application/wasm` → instance (`add(20,22) === 42`); the same bytes as `application/octet-stream` → `TypeError` mentioning the MIME type; the fallback still loads them.

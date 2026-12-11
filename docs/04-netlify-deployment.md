# 04 — Deploying on Netlify as a static site: serving opencv.js and its WebAssembly

> **Source status: read this first.** docs.netlify.com could **not** be reached from the research
> environment (its network allowlist blocks it), and Netlify's docs are not published in a public repo.
> What is verified:
> - the Netlify CLI `deploy` command reference (repo `netlify/cli`, `docs/commands/deploy.md`): it
>   *"Process[es] redirects and headers from netlify.toml or _redirects/_headers files"*;
> - Netlify's own `headers-parser` package (repo `netlify/build`), which *"Parses headers rules from both
>   `_headers` and `netlify.toml`"*;
> - file sizes, measured by us;
> - the MIME requirement for `.wasm`, from MDN.
>
> Items marked **[verify]** come from general knowledge of Netlify and must be checked against
> https://docs.netlify.com/routing/headers/ and https://docs.netlify.com/platform/caching/ before
> the team relies on them. Section 6 gives the `curl -I` checks that prove the final behaviour on the
> real deploy, whatever the docs say.

---

## 1. Why this works as a pure static site

Everything runs in the browser: HTML/CSS/JS, `opencv.js` (with its embedded Wasm), the worker script,
and optional ML model files. There is no server code, database, or Netlify Function. IndexedDB lives in
each user's browser. So Netlify only needs to serve files over HTTPS, and **HTTPS is required**
anyway for `getUserMedia` (webcam) and for `navigator.storage.persist()` (secure-context APIs, MDN).

Suggested layout (publish directory = `public/`, or `dist/` if a bundler is used):

```
public/
  index.html
  css/app.css
  js/main.js                 # UI, IndexedDB, worker supervision
  js/cv-worker.js            # importScripts('/vendor/opencv-4.13.0.js')
  vendor/opencv-4.13.0.js    # version in the FILE NAME -> cacheable forever
  models/espcn_x2.onnx       # optional (doc 01 §7)
  _headers                   # copied as-is into the deploy
netlify.toml                 # at repo root
```

```toml
# netlify.toml
[build]
  publish = "public"
  # command = ""   # no build step needed for plain HTML/JS
```

## 2. File size

| File | Raw | gzip | Brotli | Source |
|---|---|---|---|---|
| opencv.js 4.12.0 (single-file, Wasm base64-inlined) | 10.9 MB | 3.5 MB | 2.5 MB | measured |
| opencv.js 5.0.0 | 13.3 MB | 3.8 MB | 2.7 MB | measured |
| opencv.js 4.13.0 (the one we ship) | ≈ 11 MB expected | ≈ 3.5 MB | ≈ 2.5 MB | estimate: download `https://docs.opencv.org/4.13.0/opencv.js` and record the real numbers |

Implications:
- This is the biggest asset by far. First visit downloads ~2.5–3.5 MB compressed. Make sure the UI
  renders **before** it loads (worker loads it in the background; show "Loading image engine… n %").
- Netlify compresses text responses (gzip/Brotli) automatically for clients that send
  `Accept-Encoding` **[verify]**. Check `content-encoding` with curl (section 6).
- An ~11 MB single file is fine to deploy, but **[verify]** any per-file size limit for your deploy method
  (Git-based deploy, CLI, or drag-and-drop) on Netlify's "Deploy" docs page.
- Smaller alternatives, if needed: a **custom build** with a trimmed `opencv_js.config.py` whitelist (only
  the ~30 functions from doc 01), and/or `--disable_single_file` (separate `opencv.wasm`, which saves
  the ~33 % base64 overhead and enables streaming compilation, but then needs the correct
  `application/wasm` MIME type, section 3).
- Commit the file to the repo (it is a vendored, versioned artifact), or download it in a build
  command. Do **not** load it from `docs.opencv.org` at runtime.

## 3. MIME types

- `.js` must be served as JavaScript (`text/javascript`/`application/javascript`); Netlify does this
  by extension.
- **`.wasm` must be `application/wasm`** if we ever ship a separate wasm file. MDN:
  `WebAssembly.instantiateStreaming()` *"rejects with a TypeError"* on any other MIME type (Emscripten
  then falls back to a slower non-streaming path, or fails). Netlify generally maps `.wasm` correctly
  **[verify]**, but setting it explicitly in `_headers` costs nothing.
- `.onnx` / `.pb` model files: serve as `application/octet-stream`.
- Add `X-Content-Type-Options: nosniff` so browsers never guess types.

## 4. Caching headers

Netlify's default for static files is `Cache-Control: public, max-age=0, must-revalidate`: the browser
re-validates every time (fast 304s via ETag), and each new deploy is visible immediately **[verify]**.

That default is correct for `index.html`, `main.js` and `cv-worker.js`. For the big vendored engine we want
"download once, keep forever", which is safe **only because the version is in the file name**. A new
OpenCV version gets a new file name (`opencv-4.13.1.js`), and `cv-worker.js` points to it.

`public/_headers`:

```
# Big, immutable, versioned engine and models: cache for a year, never revalidate
/vendor/*
  Cache-Control: public, max-age=31536000, immutable

/models/*
  Cache-Control: public, max-age=31536000, immutable
  Content-Type: application/octet-stream

# Only relevant if a --disable_single_file build ships a separate .wasm
/*.wasm
  Content-Type: application/wasm
  Cache-Control: public, max-age=31536000, immutable

# Everything else: Netlify default (always revalidate) + safe hardening
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(self)
```

The same thing in `netlify.toml` form (both formats are parsed by Netlify's headers-parser):

```toml
[[headers]]
  for = "/vendor/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

[[headers]]
  for = "/*.wasm"
  [headers.values]
    Content-Type = "application/wasm"
```

**Never** put `immutable` on `index.html`, `main.js`, or `cv-worker.js` unless they are also content-hashed
by a bundler. Otherwise users get stuck on an old app version (doc 05, "stale cache").

### Optional: offline support

A small service worker can pre-cache `index.html`, the JS, and `/vendor/opencv-4.13.0.js` in the Cache API,
so the restorer works offline after the first visit. Since the library is already in IndexedDB, the app
then works fully offline. Version the cache name and delete old caches on `activate`. A buggy service
worker is a classic "the site won't update" cause. DevTools: Application → Service workers →
Unregister / "Update on reload" (doc 05).

## 5. Only if we adopt the threaded (pthreads) OpenCV build

The default build is single-threaded and needs **no** special headers. A `--threads` build needs
`SharedArrayBuffer`, so the page must be cross-origin isolated (MDN `crossOriginIsolated`):

```
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
```

Check `self.crossOriginIsolated === true` at runtime and fall back to the single-threaded build
otherwise. With COEP, any cross-origin asset (fonts, CDN images) must send CORS/CORP headers or it is blocked.

## 6. Deploy and verify

```bash
npm i -g netlify-cli
netlify deploy --dir=public            # draft URL (a different origin -> empty IndexedDB library!)
netlify deploy --dir=public --prod     # production
```

After deploying, prove the headers on the real site:

```bash
curl -sI -H 'Accept-Encoding: br, gzip' https://<site>.netlify.app/vendor/opencv-4.13.0.js | grep -iE 'HTTP/|content-type|content-encoding|cache-control|content-length'
# expect: 200, javascript content-type, content-encoding br (or gzip), cache-control max-age=31536000, immutable

curl -sI https://<site>.netlify.app/ | grep -iE 'cache-control|x-content-type-options'
# expect: public, max-age=0, must-revalidate  (+ nosniff)
```

In Chrome: DevTools → Network → select `opencv-4.13.0.js` → **Headers** (check type, encoding, cache) and
the **Size** column ("disk cache" on the second visit). Also check the Console for
`OpenCV.js is ready` / our `ready` message.

## 7. Checklist for the deployment agent

- [ ] `opencv.js` pinned to 4.13.0, self-hosted under a versioned file name.
- [ ] `_headers` with `immutable` only on versioned assets; `.wasm` → `application/wasm`.
- [ ] HTTPS site (Netlify default); webcam tested on the production URL.
- [ ] `curl -I` checks from section 6 pass; Brotli/gzip confirmed.
- [ ] Load time measured on a throttled "Fast 4G" profile; UI usable before the engine loads.
- [ ] Remember: deploy previews and branch deploys are **separate origins**, with separate IndexedDB
      libraries. The demo should use the production URL.

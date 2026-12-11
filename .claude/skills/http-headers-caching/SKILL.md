---
name: http-headers-caching
description: "Configure Netlify _headers: immutable caching only for versioned assets (/vendor, /models), application/wasm for .wasm, revalidate for HTML/JS, and verify with curl -I. Use when changing caching, MIME types or asset paths."
metadata:
  roster-id: H2
  owner: netlify-deploy-engineer
  shared-by: [webassembly-expert]
---
# HTTP headers & caching (`public/_headers`)

```
/vendor/*
  Cache-Control: public, max-age=31536000, immutable
/models/*
  Cache-Control: public, max-age=31536000, immutable
  Content-Type: application/octet-stream
/*.wasm
  Content-Type: application/wasm
  Cache-Control: public, max-age=31536000, immutable
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
```
- `immutable` only on files whose **name contains the version**. HTML and app JS keep Netlify's revalidate default [verify].
- Verify: `curl -sI -H 'Accept-Encoding: br, gzip' https://<site>/vendor/opencv-4.13.0.js` → 200, JS type, `content-encoding: br|gzip`, cache-control immutable.

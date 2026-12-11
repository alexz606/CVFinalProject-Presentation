# Example 03: ES modules need a real server and a JavaScript MIME type

**What good looks like** (`../../docs/01-es-modules-static-app.md`)
- The app is plain `<script type="module">` with relative `import`s. There is no bundler.
- The host serves `.js` as `text/javascript`. Check this on every deploy (`curl -sI https://<site>/js/main.js | grep -i content-type`).
- Develop with a local server, never `file://`.

`module-mime.test.mjs` (headless Chromium) loads the same two-module page three ways: `text/javascript` runs it; `text/plain` is refused with Chromium's "strict MIME type checking" error; `file://` doesn't run it either.

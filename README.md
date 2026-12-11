# Old Photo Restorer

A browser-only app that restores old photos. Upload a photo (or take one with the webcam) and the app removes scratches and dust, reduces noise, sharpens, and enlarges it 2× with a small neural network. Every restored photo is saved, with its original, in a library that survives a page refresh. Photos never leave your device.

- **OpenCV.js 4.12** (OpenCV compiled to WebAssembly) does the computer vision, only inside a **Web Worker**, so the page never freezes.
- **FSRCNN** (a 39 KB pretrained network, Apache-2.0) runs through OpenCV's DNN module for a learned 2× enlargement (FSRCNN, a small neural network); if it can't load, the app falls back to Lanczos and says so.
- **IndexedDB** stores the library: original and restored image as Blobs, with name and date.
- **Netlify static site**: no server code, no Functions, no API keys, no third-party requests.

Pages: **Restore** (`/`), **How it works** (`/how-it-works.html`: techniques, confusion table on the 20-photo `test_set/`, two failure cases), **Resources** (`/resources.html`: every link the project relies on).

## Run locally

Requirements: Node.js 22.

```bash
npm install
npm start            # http://127.0.0.1:8080, with the same headers as netlify.toml
```

Any static server works for a quick look (`npx serve public`), but `npm start` also applies the Content-Security-Policy and caching headers from `netlify.toml`. Opening `public/index.html` from `file://` does not work (ES modules and workers need HTTP).

## Test

```bash
npm run test:unit    # pipeline, Mat-leak, super-resolution, headers, privacy, contrast, evaluation
npm run test:e2e     # headless Chromium: restore, persistence, reset, blocked upgrade, camera, cancel
npm test             # both
npm run evaluate     # re-score test_set/ and rewrite public/data/evaluation.json
```

`npm test` and `npm run test:e2e` need Playwright, which is **not** a devDependency. Run these once first:

```bash
npm install --no-save playwright
npx playwright install chromium
```

Screenshots are saved to `docs/screenshots/`. `npm run test:unit` needs neither.

## Deploy to Netlify

The site is the `public/` folder. `netlify.toml` sets `publish = "public"`, has no build command, and holds **all** response headers (page CSP, the worker's own CSP, `Permissions-Policy: camera=(self)`, `application/wasm` for `.wasm`, and `immutable` caching only for the version-named `/vendor/` and `/models/` files). Do not add a `public/_headers` file: if both set the same header, `netlify.toml` wins.

**Git-based (recommended)**
1. Push this repository to GitHub.
2. In Netlify: **Add new site > Import an existing project > GitHub**, pick the repository.
3. Branch `main`; leave the build command blank (Netlify may pre-fill one: clear it); publish directory `public` (read from `netlify.toml`). Deploy.
4. Every push to `main` deploys production; other branches and pull requests get deploy previews (separate origins, so their library starts empty).

**Drag and drop (not for a real deploy)**: in Netlify, **Add new site > Deploy manually** and drop the `public/` folder. **Warning:** a dropped folder has no `netlify.toml`, so the site gets **no CSP and no caching headers**. Use Git or the CLI for a real deploy.

**CLI** (run it from the repository root: the CLI reads `netlify.toml` from there)
```bash
npm i -g netlify-cli
netlify login
netlify deploy --dir=public          # draft URL
netlify deploy --dir=public --prod   # production
```

**After deploying, check the headers:**
```bash
npm run check:headers                                                        # config check: netlify.toml, no network
node scripts/check-headers.mjs --url https://<your-site>.netlify.app         # live check against the deployed site
```
Manual alternative with curl:
```bash
curl -sI https://<site>/ | grep -i content-security-policy                 # strict, no unsafe-eval
curl -sI https://<site>/js/cv-worker.js | grep -i content-security-policy  # exactly one, with 'unsafe-eval'
curl -sI https://<site>/vendor/opencv-4.12.0.js | grep -i cache-control     # immutable
```
Then load the site, restore a sample photo, refresh, and check it is still in the library.

## Project structure

```
public/                    the deployed site
  index.html               Restore screen
  how-it-works.html        techniques, confusion table, failure cases
  resources.html           every link the project relies on
  js/main.js               UI and flow (no OpenCV here)
  js/engine.js             worker supervisor: ready/job timeouts, cancel, restart
  js/cv-worker.js          the only place OpenCV runs
  js/pipeline.js           pure restoration functions (same file runs in the worker and in Node tests)
  js/storage.js            IndexedDB library: versioned schema, atomic saves, reset
  css/tokens.css, app.css  design tokens and styles
  vendor/opencv-4.12.0.js  self-hosted OpenCV.js (+ licence)
  models/fsrcnn-x2-1.0.0.pb  super-resolution model (+ licence)
  samples/                 two synthetic sample photos
  data/evaluation.json     test-set scores shown on How it works
  img/eval/                before / mask / after thumbnails of the two failures
netlify.toml               publish folder and all headers
test_set/                  20 test photos + labels.json (by-eye labels with reasons)
scripts/                   serve, check-headers, evaluate-test-set, make-samples, get-model, patch-tf-depthtospace
tests/unit, tests/e2e      node:test suites
docs/README.md              the guide: the project's research notes (index)
docs/contracts/            worker protocol, storage API, pipeline params, design tokens
docs/build-log.md          who did what, hand-offs and reviews
public/THIRD_PARTY_NOTICES.txt  asset/version/licence table, OpenCV and FSRCNN licences (FSRCNN file is modified; see notice)
```

## If the app gets stuck

Reload; close other tabs of the app; use **Reset app data** at the bottom of the Restore page; as a last resort, Chrome DevTools > Application > Storage > Clear site data.

## Licences

App code: MIT. OpenCV and the FSRCNN model: Apache-2.0, see `public/THIRD_PARTY_NOTICES.txt`.

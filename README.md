# Old Photo Restorer

A browser-only app that restores old photos. Upload a photo (or take one with the webcam) and the app removes scratches and dust, reduces noise, sharpens, and enlarges it 2× with a small neural network. Every restored photo is saved, with its original, in a library that survives a page refresh. Photos never leave your device.

- **OpenCV.js 4.12** (OpenCV compiled to WebAssembly) does the computer vision, only inside a **Web Worker**, so the page never freezes.
- **FSRCNN** (a 39 KB pretrained network, Apache-2.0) runs through OpenCV's DNN module for a learned 2× enlargement. If the model can't load or fails mid-job, the app falls back to Lanczos and says so.
- **IndexedDB** stores the library: original and restored image as Blobs, with name and date.
- **Netlify static site**: no server code, no Functions, no API keys, no third-party requests.

Pages: **Restore** (`/`), **How it works** (`/how-it-works.html`: techniques, confusion table and per-photo counts on the 20-photo `test_set/`, fragile decisions, two failure cases), **Resources** (`/resources.html`: every link the project relies on).

## Run locally

Requirements: Node.js 22 or later (`engines` in `package.json`).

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
node scripts/evaluate-test-set.mjs --thumbs --browser   # also rebuild thumbnails and the browser-decoder check (needs Playwright)
```

`npm test` and `npm run test:e2e` need Playwright, which is **not** a devDependency. Run these once first:

```bash
npm install --no-save playwright
npx playwright install chromium
```

Screenshots are saved to `docs/screenshots/`. `npm run test:unit` needs neither.

## Deploy to Netlify

The site is the `public/` folder. `netlify.toml` sets `publish = "public"`, has no build command, and holds **all** response headers (page CSP, the worker's own CSP, `Permissions-Policy: camera=(self)`, `application/wasm` for `.wasm`, and `immutable` caching only for the version-named `/vendor/` and `/models/` files). Do not add a `public/_headers` file: if both set the same header, `netlify.toml` wins.

### Git-based (recommended)

1. Push this repository to GitHub.
2. In Netlify: **Add new site > Import an existing project > GitHub**, pick the repository.
3. Branch `main`; leave the build command blank (Netlify may pre-fill one: clear it); publish directory `public` (read from `netlify.toml`). Deploy.
4. Netlify publishes **every push to `main` to production**. Other branches and pull requests get deploy previews (separate origins, so their library starts empty).
5. Protect `main` in GitHub (**Settings > Branches > Add branch protection rule**, branch `main`, **Require status checks to pass before merging**, select the check **test** (listed as "CI / test"; it appears after the workflow has run once)). Then nothing reaches production unless the CI workflow passes (described in the Continuous integration section).
6. Optional: if you want QA and privacy sign-off before anything goes live, stop automatic publishing in Netlify (**Deploys > Stop auto publishing** [verify]). Each push still builds a deploy. After the checks, open the checked deploy and choose **Publish deploy** by hand.

### Continuous integration

`.github/workflows/ci.yml` is a GitHub Actions workflow named **CI**. It runs on every push and pull request, in this order:

| Step | What it checks |
|---|---|
| Header check | `npm run check:headers` reads `netlify.toml` |
| Unit tests | `npm run test:unit` |
| Team validator | `python3 scripts/validate_team.py` |
| Playwright e2e | `npm run test:e2e` in headless Chromium |

### Drag and drop

> **Warning: a dropped folder ignores `netlify.toml`, so EVERY custom header is lost.** The site is then served without:
> - Content-Security-Policy (the page CSP and the worker's own CSP),
> - `X-Content-Type-Options: nosniff`,
> - `Referrer-Policy: no-referrer`,
> - `Permissions-Policy` (`camera=(self)`),
> - `Cross-Origin-Opener-Policy: same-origin`,
> - the `immutable` caching for `/vendor/` and `/models/` (and the other `Cache-Control` rules).
>
> Use it only for a quick look. **Never use it for production.**

To try it: in Netlify, **Add new site > Deploy manually** and drop the `public/` folder.

### CLI

Run these from the repository root: the CLI reads `netlify.toml` from there, and the headers come from that root file.

```bash
npm i -g netlify-cli
```

```bash
netlify login
```

Link this folder to a site (`link` for an existing site, `init` for a new one) [verify]:

```bash
npx netlify-cli link
```

```bash
netlify deploy --dir=public          # draft URL
```

```bash
netlify deploy --dir=public --prod   # production
```

### After deploying, check the headers

The post-deploy check below confirms that the headers from `netlify.toml` are really served [verify]. First the config check (no network):

```bash
npm run check:headers
```

Then the live check against the deployed site:

```bash
npm run check:headers -- --url https://<your-site>.netlify.app
```

Manual alternative with curl. The page CSP is strict, with no `unsafe-eval`:

```bash
curl -sI https://<site>/ | grep -i content-security-policy
```

The worker has exactly one CSP, with `'unsafe-eval'`:

```bash
curl -sI https://<site>/js/cv-worker.js | grep -i content-security-policy
```

The vendored engine is `immutable`:

```bash
curl -sI https://<site>/vendor/opencv-4.12.0.js | grep -i cache-control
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
  js/how-it-works.js       renders the How it works page from data/evaluation.json
  css/tokens.css, app.css  design tokens and styles
  vendor/opencv-4.12.0.js  self-hosted OpenCV.js
  vendor/opencv-4.12.0.LICENSE.txt  its licence
  models/fsrcnn-x2-1.0.0.pb  super-resolution model
  models/fsrcnn-x2-1.0.0.LICENSE.txt  its licence
  img/icon.svg             app icon
  samples/                 two synthetic sample photos
  data/evaluation.json     test-set scores shown on How it works
  img/eval/                before / mask / after thumbnails of the two failures
netlify.toml               publish folder and all headers
.github/workflows/ci.yml   the CI workflow: header check, unit tests, team validator, e2e
test_set/                  20 test photos + labels.json (by-eye labels with reasons)
scripts/                   serve, check-headers, evaluate-test-set, make-samples, get-model.sh, patch-tf-depthtospace
tests/unit, tests/e2e      node:test suites
docs/README.md              the guide: the project's research notes (index)
docs/contracts/            worker protocol, storage API, pipeline params, design tokens
docs/build-log.md          who did what, hand-offs and reviews
public/THIRD_PARTY_NOTICES.txt  asset/version/licence table, OpenCV and FSRCNN licences (FSRCNN file is modified; see notice)
THIRD_PARTY_NOTICES.md     pointer to the file above
```

## Results and limits

On the 20-photo `test_set/` the damage detector scores TP 6, FP 5, FN 1, TN 8: accuracy 0.70, precision 0.545, recall 0.857, at a threshold of 3.5 marks per megapixel.

- **Not a held-out score.** The thresholds were tuned on these same 20 photos.
- **Labels are not independent.** An AI agent labelled the photos by eye. A reviewer agent and QA later corrected one label (Photo 11, now damaged); before that the table was TP 5, FP 6, FN 1, TN 8.
- **Fragile decisions.** 11 of 20 photos (2, 3, 4, 6, 14, 15, 16, 17, 18, 19, 20) would flip with one mark more or less, or sit within 10% of the threshold (Photo 3: 0.3%). Five of them (6, 15, 17, 18, 20) have no marks but would flip with one. Node and Chromium decode JPEGs slightly differently: all 20 decisions match, but Photo 13 gives 3 marks in Node and 2 in Chromium.
- **Giant textured regions are skipped.** On *The Lost Cyclist* one blob covers 58.5% of the frame and is dropped, so the app counts 0 marks (the false negative). The optional split mode catches it only via its border and a torn corner, and raises false positives from 5 to 10, so it is off.
- The FSRCNN-beats-Lanczos PSNR claim was measured on downscaled photos, not real old scans.
- Photos over 1200 px are processed at 1200 px, so they lose detail. The OpenCV.js file is 10.87 MB uncompressed.

Per-photo counts and margins are on the **How it works** page and in `public/data/evaluation.json`.

## If the app gets stuck

Reload; close other tabs of the app; use **Reset app data** at the bottom of the Restore page; as a last resort, Chrome DevTools > Application > Storage > Clear site data.

## Licences

App code: MIT. OpenCV and the FSRCNN model: Apache-2.0, see `public/THIRD_PARTY_NOTICES.txt`.

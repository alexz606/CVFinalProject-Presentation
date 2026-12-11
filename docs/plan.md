# Build plan: Old Photo Restorer v1

The plan Juno (orchestrator) used to build the app and make it ready for Netlify, by phase, with one owner role per task. Status is final. See `build-log.md` for how each task was actually carried out, and why the expert roles were not separate subagents in this session.

## Phases and gates (`expert-roster.md` §5)

| Phase | Exit gate | Decision |
|---|---|---|
| Design | Four contracts written and frozen; labels written before the detector ran | passed |
| Build | Every module has unit or e2e tests; no `cv.*` on the page; every Mat deleted in `finally` | passed |
| Test | 31 unit + 10 e2e green; heap stable over repeated restores; refresh persistence proven; AA contrast | passed |
| Deploy-ready | Headers validated with Netlify's parser; egress and licence audit green; knowledge examples and team validator green | passed (production deploy is the user's step; no Netlify CLI here) |

## Tasks

| # | Task | Owner role | Depends on | Output | Acceptance check | Status |
|---|---|---|---|---|---|---|
| D1 | Check what the 4.12 build has (`cv.dnn`, `readNetFromTensorflow`); choose the super-resolution route | opencv-js-expert | none | decision (a): FSRCNN via `cv.dnn` | FSRCNN PSNR beats Lanczos | done |
| D2 | Pipeline parameters contract | opencv-js-expert | D1 | `contracts/pipeline-params.md` | consumed by worker, UI, pages | done |
| D3 | Worker protocol contract | webassembly-expert | none | `contracts/worker-protocol.md` | consumed by `engine.js` | done |
| D4 | Storage API contract | indexeddb-expert | none | `contracts/storage-api.md` | consumed by `main.js` | done |
| D5 | Design tokens contract | ui-designer-apple-liquid-glass | none | `contracts/design-tokens.md`, `css/tokens.css` | contrast test | done |
| D6 | Flow and states | ux-designer-apple-hig | D3 | `ux-flow.md` | e2e covers each state | done |
| D7 | Ground-truth labels for `test_set/` (by eye, before the detector) | qa-test-engineer | none | `test_set/labels.json` | 20 labels with reasons | done |
| B1 | Pipeline (`pipeline.js`), model patch and vendor | opencv-js-expert | D1, D2 | `public/js/pipeline.js`, `public/models/` | `tests/unit/pipeline.test.mjs` | done |
| B2 | Worker and supervisor | webassembly-expert | D3, B1 | `cv-worker.js`, `engine.js` | e2e: ready, cancel, responsiveness | done |
| B3 | Storage module and Reset app data | indexeddb-expert | D4 | `storage.js` | e2e: persistence, reset, blocked upgrade | done |
| B4 | App shell, camera, compare, library | frontend-engineer | D5, D6, B2, B3 | `index.html`, `main.js` | e2e suite | done |
| B5 | Styling | ui-designer-apple-liquid-glass | D5, B4 | `app.css` | contrast and token tests, screenshots | done |
| B6 | Evaluation script, confusion table, failure thumbnails | qa-test-engineer | B1, D7 | `scripts/evaluate-test-set.mjs`, `public/data/evaluation.json` | `tests/unit/evaluation.test.mjs` | done |
| B7 | How it works and Resources pages | technical-writer | B6 | two pages | e2e page test | done |
| B8 | `netlify.toml`, local server with the same headers | netlify-deploy-engineer | B2 | `netlify.toml`, `scripts/serve.mjs` | `tests/unit/headers.test.mjs` | done |
| B9 | CSP, egress, licences, notices | privacy-security-reviewer | B8 | `THIRD_PARTY_NOTICES.*` | `tests/unit/privacy.test.mjs`, e2e no-egress | done |
| T1 | Unit + e2e suites, sample photos, screenshots | qa-test-engineer | all B | `tests/`, `public/samples/`, `docs/screenshots/` | `npm test` green | done |
| R1 | README with deploy steps | technical-writer | B8 | `README.md` | docs linter | done |

## Batches (what could run in parallel)

1. D1, D3, D4, D5, D7 (no shared files).
2. D2, D6.
3. B1, B3, B5 tokens part, B8.
4. B2, B6.
5. B4, B7, B9.
6. T1, R1, reviews.

## Decisions recorded here
- **Super resolution:** option (a). FSRCNN x2 (Apache-2.0) loaded with `cv.readNetFromTensorflow`. OpenCV.js 4.12's TF importer rejects the `DepthToSpace` attribute name `block_size`; `scripts/patch-tf-depthtospace.mjs` renames it to `blocksize` without touching the weights. If the model fails to load, the UI says "Lanczos interpolation (not super resolution)".
- **Headers:** all in `netlify.toml` (the user asked for it there); no `public/_headers`. This differs from the knowledge note `netlify-deploy-engineer/docs/02-headers-file.md`, which keeps them in `_headers`; the rule "never set the same header twice for a path" is kept and tested.
- **Saving:** every restore is saved automatically (the request says "stores every photo").
- **"The guide":** ambiguous; Resources links both `docs/README.md` and `knowledge/README.md`.

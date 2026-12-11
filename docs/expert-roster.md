# Expert roster: the agent team for the Old Photo Restorer

**Project decision (fixed):** everything runs in the browser and is deployed to **Netlify as a static
site**, with no servers, no backend code and no API keys. **OpenCV.js** does the computer vision,
**WebAssembly** makes it fast and runs inside a **Web Worker**, and **IndexedDB** keeps the scan library.
Background research is in [`README.md`](README.md) and docs 01–05.

Because the app is browser-only, the team has **no** backend, API, database-administrator, cloud/DevOps-
infrastructure, authentication or ML-training roles (see §4). Every remaining role maps to something
the shipped static site actually needs.

---

## 1. The roster (12 agents)

Legend: ★ = required by the project brief.

| # | Agent id | Persona | Role | One-line job description |
|---|---|---|---|---|
| 1 | `orchestrator` ★ | — | Orchestrator / tech lead | Runs the team: turns the brief into milestones and tasks, routes each task to the right expert, resolves conflicts between them, and signs off on each phase (design → build → test → deploy). |
| 2 | `meta-agent` ★ | — | Meta agent | Designs and maintains the agents themselves: writes and tunes their prompts, skills and hand-off contracts, watches for overlap or gaps in the roster, and improves the team after each milestone. |
| 3 | `opencv-js-expert` ★ | — | Computer-vision engineer | Owns the restoration pipeline in OpenCV.js (scratch mask + inpaint, denoise, CLAHE, sharpen, enlarge, plus auto-crop with contours and perspective warp), with correct Mat types and a `delete()` for every Mat. |
| 4 | `webassembly-expert` ★ | — | WebAssembly & worker runtime engineer | Owns how opencv.js is loaded, initialised and run: the hang-safe `cvReady()`, the classic Web Worker, transfers in and out, heap limits, leak detection, worker restart, and an optional SIMD/threads build. |
| 5 | `indexeddb-expert` ★ | — | Browser-storage engineer | Owns the scan library: IndexedDB schema (`scans`, `images`, `settings`, `history`), versioned migrations, atomic transactions, blocked-upgrade handling, quota/persistence, and export. |
| 6 | `ui-designer-apple-liquid-glass` | **Sable** | Visual (UI) designer | Designs an Apple-style "Liquid Glass" look: translucent material layers, depth, typography, colour, iconography and motion, delivered as design tokens and component specs the frontend can build. |
| 7 | `ux-designer-apple-hig` | **Wren** | Interaction (UX) designer | Designs the flows to Apple Human Interface Guidelines (upload/capture → restore → compare → save → library), including empty, loading, error, cancel and "storage full" states, and accessibility. |
| 8 | `frontend-engineer` | — | Web app engineer | Builds the static app shell in HTML/CSS/vanilla-JS ES modules: upload and webcam capture, before/after viewer, library grid, settings, and the UI side of the worker and IndexedDB. |
| 9 | `qa-test-engineer` | — | Quality & testing engineer | Proves it works: unit tests for the pipeline (opencv.js in Node), Playwright end-to-end tests in Chromium, memory-leak and refresh-persistence tests, image-quality checks on a fixed photo set, and DevTools-based bug reports. |
| 10 | `netlify-deploy-engineer` | — | Static hosting & release engineer | Ships it: the publish folder, a self-hosted versioned `opencv.js`, `_headers` (cache, MIME, security), Netlify deploys and previews, and post-deploy `curl -I` and Lighthouse checks. |
| 11 | `privacy-security-reviewer` | — | Privacy & web-security reviewer | Guarantees photos never leave the device: Content-Security-Policy, `Permissions-Policy` for the camera, no third-party requests or secrets, safe file handling, and a clear privacy note for users. |
| 12 | `technical-writer` | — | Docs & presentation writer | Writes the user Help page (including the DevTools reset recipe), the README, architecture notes and the final-project presentation and demo script. |

**Who hands off to whom**

```
orchestrator ─┬─► ux-designer-apple-hig (Wren) ─► ui-designer-apple-liquid-glass (Sable) ─► frontend-engineer
              ├─► opencv-js-expert ◄──► webassembly-expert ─► frontend-engineer (worker API contract)
              ├─► indexeddb-expert ─► frontend-engineer (storage module API)
              ├─► qa-test-engineer  (tests every hand-off; files bugs back to the owner)
              ├─► privacy-security-reviewer (reviews before each deploy)
              ├─► netlify-deploy-engineer (ships after QA + privacy sign-off)
              └─► technical-writer (docs + presentation from the final build)
meta-agent ── observes all agents; edits their definitions; reports to orchestrator
```

---

## 2. Skills and which agents share them

Each skill lists the **owner** (the agent accountable for it) and the **sharers** (other agents that
must also have it to do their own job or review someone else's work).

### A. Team & process

| # | Skill | Owner | Shared by |
|---|---|---|---|
| A1 | Planning & task decomposition (milestones, acceptance criteria, dependency ordering) | orchestrator | meta-agent |
| A2 | Agent design: prompts, skill definitions, hand-off contracts, roster gap analysis | meta-agent | orchestrator |
| A3 | Code review & integration (reading other agents' diffs, resolving interface conflicts) | orchestrator | meta-agent, qa-test-engineer, privacy-security-reviewer |
| A4 | Git/GitHub workflow (branches, commits, PRs to `main`) | orchestrator | meta-agent, netlify-deploy-engineer, frontend-engineer, technical-writer |
| A5 | Writing technical docs & specs | technical-writer | orchestrator, meta-agent, ux-designer-apple-hig, ui-designer-apple-liquid-glass |

### B. Computer vision (OpenCV.js)

| # | Skill | Owner | Shared by |
|---|---|---|---|
| B1 | OpenCV.js API & Mat model (types, channels, `CV_8UC4` vs RGB, `matFromImageData`, `exceptionFromPtr`) | opencv-js-expert | webassembly-expert, qa-test-engineer |
| B2 | Classical restoration: morphological top-hat/black-hat scratch masks, `inpaint`, `medianBlur`, `bilateralFilter`, CLAHE, unsharp mask, `resize` (Cubic/Lanczos) | opencv-js-expert | qa-test-engineer |
| B3 | Geometry: Canny, `adaptiveThreshold`, `findContours`, `approxPolyDP`, `getPerspectiveTransform`, `warpPerspective` | opencv-js-expert | — |
| B4 | Knowing what the opencv.js build lacks (no `fastNlMeans`, `dnn_superres`, `createCLAHE`) and choosing substitutes; optional `cv.dnn` ONNX super-resolution | opencv-js-expert | webassembly-expert |
| B5 | Image-quality evaluation (PSNR/SSIM, fixed before/after photo set, visual diffs) | qa-test-engineer | opencv-js-expert |
| B6 | Explaining CV parameters to users (sliders, presets, honest "enlarge" wording) | ux-designer-apple-hig | opencv-js-expert, technical-writer |

### C. WebAssembly & concurrency

| # | Skill | Owner | Shared by |
|---|---|---|---|
| C1 | Emscripten/opencv.js loading & readiness (Promise vs thenable Module, the `cvReady()` helper, load timeout) | webassembly-expert | opencv-js-expert, frontend-engineer |
| C2 | Wasm linear memory: 128 MiB start, 1 GiB cap, no shrinking, detached views, `delete()` discipline, leak hunting | webassembly-expert | opencv-js-expert, qa-test-engineer |
| C3 | Web Workers: classic worker + `importScripts`, message protocol, `terminate()`, timeouts, cancel, restart, job queue | webassembly-expert | frontend-engineer, opencv-js-expert |
| C4 | Transferables & image plumbing: `ImageBitmap`, `OffscreenCanvas`, `ImageData`, `convertToBlob`, object URLs | webassembly-expert | frontend-engineer, opencv-js-expert |
| C5 | Custom opencv.js builds (trimmed whitelist, `--disable_single_file`, `--simd`, `--threads`) | webassembly-expert | netlify-deploy-engineer |
| C6 | Cross-origin isolation (COOP/COEP) for a threaded build | webassembly-expert | netlify-deploy-engineer, privacy-security-reviewer |
| C7 | Performance profiling (DevTools Performance & Memory panels, Chrome Task Manager, long tasks) | webassembly-expert | qa-test-engineer, frontend-engineer |

### D. Browser storage (IndexedDB)

| # | Skill | Owner | Shared by |
|---|---|---|---|
| D1 | IndexedDB schema design: stores, keyPaths, indexes, Blob storage | indexeddb-expert | frontend-engineer |
| D2 | Versioning & migrations (`onupgradeneeded`, fall-through on `oldVersion`, `VersionError`) | indexeddb-expert | qa-test-engineer |
| D3 | Transactions: scope/mode, auto-commit rules, atomic multi-store saves, `durability`, error/abort handling | indexeddb-expert | frontend-engineer, qa-test-engineer |
| D4 | Multi-tab safety: `onversionchange → close()`, `onblocked` banners, `deleteDatabase` blocking | indexeddb-expert | frontend-engineer, ux-designer-apple-hig |
| D5 | Quota, eviction & persistence (`estimate()`, `persist()`, `QuotaExceededError`, Safari eviction, private mode) | indexeddb-expert | frontend-engineer, ux-designer-apple-hig, privacy-security-reviewer |
| D6 | Export/import of the library (download PNG/ZIP, re-import) | indexeddb-expert | frontend-engineer |
| D7 | Chrome DevTools Application panel: IndexedDB view/refresh/delete, Storage pane, Clear site data, simulated quota | indexeddb-expert | qa-test-engineer, technical-writer, netlify-deploy-engineer |

### E. Design (Apple-style)

| # | Skill | Owner | Shared by |
|---|---|---|---|
| E1 | Apple Liquid Glass visual language: translucent materials, `backdrop-filter`, layering/depth, specular highlights, light/dark | ui-designer-apple-liquid-glass (Sable) | frontend-engineer |
| E2 | Design system & tokens: type scale (system font stack), colour, radii, spacing, elevation, motion curves → CSS custom properties | ui-designer-apple-liquid-glass (Sable) | frontend-engineer, ux-designer-apple-hig |
| E3 | Iconography & image-centric layout (before/after slider, photo grid, full-bleed viewer) | ui-designer-apple-liquid-glass (Sable) | ux-designer-apple-hig |
| E4 | Apple Human Interface Guidelines: navigation, sheets, toolbars, feedback, progressive disclosure | ux-designer-apple-hig (Wren) | ui-designer-apple-liquid-glass (Sable) |
| E5 | Flow & state design: onboarding, capture, processing/progress, cancel, errors, empty library, storage full, update-available | ux-designer-apple-hig (Wren) | frontend-engineer, technical-writer |
| E6 | Accessibility: WCAG 2.2 AA contrast on glass, keyboard/VoiceOver, `prefers-reduced-motion` and `prefers-reduced-transparency`, alt text | ux-designer-apple-hig (Wren) | ui-designer-apple-liquid-glass (Sable), frontend-engineer, qa-test-engineer |
| E7 | Usability testing & heuristic review of the built app | ux-designer-apple-hig (Wren) | qa-test-engineer |

### F. Frontend engineering

| # | Skill | Owner | Shared by |
|---|---|---|---|
| F1 | Semantic HTML, modern CSS (grid, custom properties, `backdrop-filter` fallbacks), vanilla-JS ES modules, no build step or a minimal bundler | frontend-engineer | ui-designer-apple-liquid-glass (Sable), technical-writer |
| F2 | File input, drag-and-drop, HEIC/large-image handling, `createImageBitmap` | frontend-engineer | webassembly-expert |
| F3 | Webcam capture: `getUserMedia`, secure context, permission errors, stopping tracks | frontend-engineer | ux-designer-apple-hig, privacy-security-reviewer |
| F4 | Responsive & mobile-browser behaviour (iOS Safari, Chrome Android memory limits) | frontend-engineer | ux-designer-apple-hig, qa-test-engineer |
| F5 | Optional offline support: service worker + Cache API for app shell and opencv.js | frontend-engineer | netlify-deploy-engineer, indexeddb-expert |

### G. Quality

| # | Skill | Owner | Shared by |
|---|---|---|---|
| G1 | Unit testing the pipeline in Node with opencv.js (deterministic fixtures, Mat-leak assertions) | qa-test-engineer | opencv-js-expert, webassembly-expert |
| G2 | End-to-end testing with Playwright/Chromium (upload → restore → refresh → library still there; webcam via fake device) | qa-test-engineer | frontend-engineer |
| G3 | Failure-mode testing: stuck worker, heap exhaustion, blocked upgrade (two tabs), quota exceeded, stale cache | qa-test-engineer | webassembly-expert, indexeddb-expert |
| G4 | Cross-browser checks (Chrome, Firefox, Safari) and Lighthouse (performance, accessibility, best practices) | qa-test-engineer | netlify-deploy-engineer, ux-designer-apple-hig |

### H. Static hosting, security & release

| # | Skill | Owner | Shared by |
|---|---|---|---|
| H1 | Netlify static deploys: `netlify.toml`, publish dir, Git-based and CLI deploys, deploy previews (separate origins) | netlify-deploy-engineer | orchestrator |
| H2 | HTTP headers via `_headers`: `Cache-Control … immutable` for versioned assets, `application/wasm`, compression checks with `curl -I` | netlify-deploy-engineer | webassembly-expert |
| H3 | CI on GitHub Actions (lint + unit + Playwright before Netlify deploy) | netlify-deploy-engineer | qa-test-engineer |
| H4 | Content-Security-Policy & Permissions-Policy (`camera=(self)`), `nosniff`, no inline-script surprises, worker-src | privacy-security-reviewer | netlify-deploy-engineer, frontend-engineer |
| H5 | Privacy-by-design: zero network egress of photos, no analytics/third parties, no secrets in the repo, clear data controls | privacy-security-reviewer | orchestrator, indexeddb-expert, technical-writer |
| H6 | Third-party asset licensing (OpenCV Apache-2.0, any ONNX model license, fonts) | privacy-security-reviewer | technical-writer, netlify-deploy-engineer |

### I. Communication

| # | Skill | Owner | Shared by |
|---|---|---|---|
| I1 | End-user help & troubleshooting guide (DevTools reset recipe) | technical-writer | indexeddb-expert, ux-designer-apple-hig |
| I2 | Final-project presentation & live demo script (architecture, CV pipeline, results, limits) | technical-writer | orchestrator, opencv-js-expert, ui-designer-apple-liquid-glass (Sable) |

---

## 3. Skill matrix (at a glance)

● = owner · ○ = shares the skill

| Skill group | orch | meta | opencv | wasm | idb | Sable (UI) | Wren (UX) | frontend | qa | netlify | privacy | writer |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A1 Planning | ● | ○ | | | | | | | | | | |
| A2 Agent design | ○ | ● | | | | | | | | | | |
| A3 Code review/integration | ● | ○ | | | | | | | ○ | | ○ | |
| A4 Git workflow | ● | ○ | | | | | | ○ | | ○ | | ○ |
| A5 Tech docs/specs | ○ | ○ | | | | ○ | ○ | | | | | ● |
| B1 OpenCV.js API & Mats | | | ● | ○ | | | | | ○ | | | |
| B2 Restoration algorithms | | | ● | | | | | | ○ | | | |
| B3 Contours & perspective | | | ● | | | | | | | | | |
| B4 Build gaps & substitutes | | | ● | ○ | | | | | | | | |
| B5 Image-quality metrics | | | ○ | | | | | | ● | | | |
| B6 Explaining CV params | | | ○ | | | | ● | | | | | ○ |
| C1 opencv.js loading | | | ○ | ● | | | | ○ | | | | |
| C2 Wasm memory | | | ○ | ● | | | | | ○ | | | |
| C3 Web Workers | | | ○ | ● | | | | ○ | | | | |
| C4 Transferables/canvas | | | ○ | ● | | | | ○ | | | | |
| C5 Custom builds | | | | ● | | | | | | ○ | | |
| C6 COOP/COEP | | | | ● | | | | | | ○ | ○ | |
| C7 Profiling | | | | ● | | | | ○ | ○ | | | |
| D1 Schema | | | | | ● | | | ○ | | | | |
| D2 Migrations | | | | | ● | | | | ○ | | | |
| D3 Transactions | | | | | ● | | | ○ | ○ | | | |
| D4 Multi-tab safety | | | | | ● | | ○ | ○ | | | | |
| D5 Quota & persistence | | | | | ● | | ○ | ○ | | | ○ | |
| D6 Export/import | | | | | ● | | | ○ | | | | |
| D7 DevTools Application panel | | | | | ● | | | | ○ | ○ | | ○ |
| E1 Liquid Glass visuals | | | | | | ● | | ○ | | | | |
| E2 Design tokens | | | | | | ● | ○ | ○ | | | | |
| E3 Icons & photo layout | | | | | | ● | ○ | | | | | |
| E4 Apple HIG | | | | | | ○ | ● | | | | | |
| E5 Flows & states | | | | | | | ● | ○ | | | | ○ |
| E6 Accessibility | | | | | | ○ | ● | ○ | ○ | | | |
| E7 Usability review | | | | | | | ● | | ○ | | | |
| F1 HTML/CSS/ES modules | | | | | | ○ | | ● | | | | ○ |
| F2 File & image input | | | | ○ | | | | ● | | | | |
| F3 Webcam | | | | | | | ○ | ● | | | ○ | |
| F4 Responsive/mobile | | | | | | | ○ | ● | ○ | | | |
| F5 Offline (service worker) | | | | | ○ | | | ● | | ○ | | |
| G1 Node unit tests | | | ○ | ○ | | | | | ● | | | |
| G2 Playwright e2e | | | | | | | | ○ | ● | | | |
| G3 Failure-mode tests | | | | ○ | ○ | | | | ● | | | |
| G4 Cross-browser/Lighthouse | | | | | | | ○ | | ● | ○ | | |
| H1 Netlify deploys | ○ | | | | | | | | | ● | | |
| H2 `_headers` & caching | | | | ○ | | | | | | ● | | |
| H3 CI (GitHub Actions) | | | | | | | | | ○ | ● | | |
| H4 CSP & Permissions-Policy | | | | | | | | ○ | | ○ | ● | |
| H5 Privacy-by-design | ○ | | | | ○ | | | | | | ● | ○ |
| H6 Licensing | | | | | | | | | | ○ | ● | ○ |
| I1 Help & troubleshooting | | | | | ○ | | ○ | | | | | ● |
| I2 Presentation & demo | ○ | | ○ | | | ○ | | | | | | ● |

Most-shared skills (where the team has to agree on one contract): **C3 Web Workers**, **C4 image
plumbing**, **D3–D5 IndexedDB behaviour**, **E6 accessibility** and **A3 review**. The orchestrator
should freeze these as written interfaces (worker message protocol, storage-module API, design tokens)
before the build phase starts.

---

## 4. Roles deliberately left out (and who covers the need instead)

| Not needed | Why | Covered by |
|---|---|---|
| Backend / API engineer | No server code; all processing is in the browser | opencv-js-expert + webassembly-expert |
| Server database administrator | Data lives only in each user's IndexedDB | indexeddb-expert |
| Cloud/DevOps infrastructure engineer (containers, Kubernetes, serverless) | Static files on Netlify's CDN; no Functions | netlify-deploy-engineer |
| Auth / identity engineer, secrets manager | No accounts, no API keys | privacy-security-reviewer confirms none slip in |
| ML training / data scientist | No model training; classical CV, with an optional pre-trained ONNX model | opencv-js-expert (B4) |
| Mobile-native (iOS/Android) developer | It is a web app; "Apple-style" is a design language, not a native target | Sable + Wren + frontend-engineer |
| Separate accessibility specialist | Small app; covered as a shared skill | Wren owns E6; QA verifies |

## 5. Phase ownership

| Phase | Lead | Core contributors | Gate (orchestrator sign-off) |
|---|---|---|---|
| Design | Wren (UX) | Sable (UI), opencv-js-expert (what is feasible), indexeddb-expert (library model) | Flows + design tokens + worker/storage interface specs approved |
| Build | frontend-engineer | opencv-js-expert, webassembly-expert, indexeddb-expert, Sable | Feature-complete on a deploy preview |
| Test | qa-test-engineer | Wren (usability), privacy-security-reviewer, webassembly-expert (leaks) | Unit + e2e green, no heap growth across 20 runs, refresh-persistence proven, a11y AA |
| Deploy | netlify-deploy-engineer | privacy-security-reviewer, technical-writer | `curl -I` header checks pass, Lighthouse targets met, Help page + presentation ready |
| Continuous | meta-agent | orchestrator | Retrospective after each phase; agent definitions updated |


## 6. Implementation in Claude Code

Each agent is a project subagent in `.claude/agents/<agent-id>.md`. Each skill is a project skill in
`.claude/skills/<skill-name>/SKILL.md`, whose `metadata` holds its roster id, owner and sharers. Every agent
preloads the skills it owns or shares through its `skills:` field. Only the orchestrator has the `Agent`
tool, so all hand-offs go through it (see `CLAUDE.md`). Run `python3 scripts/validate_team.py` to
check that the files and the tables above agree.

| Roster id | Skill folder |
|---|---|
| A1 | `project-planning` |
| A2 | `agent-design` |
| A3 | `code-review-integration` |
| A4 | `git-github-workflow` |
| A5 | `technical-docs-specs` |
| B1 | `opencv-js-api-mats` |
| B2 | `classical-photo-restoration` |
| B3 | `contours-perspective-geometry` |
| B4 | `opencv-js-build-gaps` |
| B5 | `image-quality-evaluation` |
| B6 | `explaining-cv-parameters` |
| C1 | `opencv-js-loading-readiness` |
| C2 | `wasm-memory-management` |
| C3 | `web-worker-supervision` |
| C4 | `image-transfer-plumbing` |
| C5 | `custom-opencv-js-builds` |
| C6 | `cross-origin-isolation` |
| C7 | `performance-profiling` |
| D1 | `indexeddb-schema-design` |
| D2 | `indexeddb-migrations` |
| D3 | `indexeddb-transactions` |
| D4 | `indexeddb-multi-tab-safety` |
| D5 | `storage-quota-persistence` |
| D6 | `library-export-import` |
| D7 | `devtools-application-panel` |
| E1 | `liquid-glass-visual-language` |
| E2 | `design-tokens` |
| E3 | `icons-photo-layout` |
| E4 | `apple-hig` |
| E5 | `flows-and-states` |
| E6 | `accessibility` |
| E7 | `usability-review` |
| F1 | `html-css-es-modules` |
| F2 | `file-image-input` |
| F3 | `webcam-capture` |
| F4 | `responsive-mobile-browsers` |
| F5 | `offline-service-worker` |
| G1 | `node-unit-tests-opencv` |
| G2 | `playwright-e2e-tests` |
| G3 | `failure-mode-testing` |
| G4 | `cross-browser-lighthouse` |
| H1 | `netlify-static-deploys` |
| H2 | `http-headers-caching` |
| H3 | `github-actions-ci` |
| H4 | `csp-permissions-policy` |
| H5 | `privacy-by-design` |
| H6 | `licensing-third-party-assets` |
| I1 | `user-help-troubleshooting` |
| I2 | `presentation-demo-script` |

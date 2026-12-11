# Agent knowledge

Each agent in `.claude/agents/` has its own folder here. Every agent's prompt has a "Before you answer" section: read every file in `knowledge/<agent-name>/` first and prefer it over memory.

- `docs/`: reference notes taken from the official documentation. Each note starts with its source link, the exact file it was read from and the retrieval date. Quotes are verbatim. Our own additions are marked *Note (ours)*, and anything not checked is marked **[verify]**.
- `examples/`: two or three small worked examples per agent that show what good looks like. Every example has a README and a `*.test.mjs` that was run; results are in `VERIFICATION.md`.

## Folders

| Agent | Sources | Examples |
|---|---|---|
| [opencv-js-expert](opencv-js-expert/) | docs.opencv.org 4.13.0 tutorials (loading, Mat, Canny, contours, warp, adaptive threshold) | Mat lifecycle and clone, document quad warp, adaptive vs global threshold |
| [webassembly-expert](webassembly-expert/) | webassembly.org, MDN (modules, memory, streaming, `application/wasm`, workers) | module memory, streaming and MIME fallback, worker transfer and terminate |
| [indexeddb-expert](indexeddb-expert/) | MDN IndexedDB, Chrome DevTools IndexedDB page | schema migration with Blobs, atomic save and rollback, blocked upgrade across two tabs |
| [ui-designer-apple-liquid-glass](ui-designer-apple-liquid-glass/) | Apple HIG (materials, color, typography, dark mode, motion), WCAG contrast definition | contrast-checked tokens, glass toolbar CSS with fallbacks |
| [ux-designer-apple-hig](ux-designer-apple-hig/) | Apple HIG (alerts, sheets, progress, feedback, privacy, sliders, accessibility) | state table, progress and cancel, camera permission flow |
| [frontend-engineer](frontend-engineer/) | MDN (ES modules, file input, createImageBitmap, OffscreenCanvas, getUserMedia, service workers) | image input, worker image round trip, module MIME check |
| [qa-test-engineer](qa-test-engineer/) | Node.js test runner, Playwright docs, Chrome DevTools memory, OpenCV PSNR | pipeline unit and quality test, e2e library persistence, engine load failure |
| [netlify-deploy-engineer](netlify-deploy-engineer/) | Netlify CLI and headers docs and parser source, GitHub Actions docs | `_headers` validation, CI workflow check |
| [privacy-security-reviewer](privacy-security-reviewer/) | MDN CSP and Permissions-Policy, Apache License 2.0, OpenCV licence | page and worker CSP, egress audit, licence notices |
| [technical-writer](technical-writer/) | MDN writing style guide, GitHub Docs (Markdown) | docs linter, Help troubleshooting, contract and demo script |
| [orchestrator](orchestrator/) | Claude Code docs: subagents, agent teams | parallel batch planner, HANDOFF router |
| [meta-agent](meta-agent/) | Claude Code docs: subagents, skills, memory | team linter, checkable retrospective |

## How the sources were read

Several official documentation sites are blocked by this project's network policy (docs.opencv.org, MDN, developer.chrome.com, docs.netlify.com, playwright.dev and others). Their content was read from the official source repositories instead: opencv/opencv at tag 4.13.0, mdn/content, GoogleChrome/developer.chrome.com, WebAssembly/website, microsoft/playwright, github/docs, netlify/cli, nodejs/node and w3c/wcag. Apple's HIG was read through Apple's own DocC JSON. Each note gives the canonical page URL and the file it was read from.

## Run the examples

```bash
npm install --prefix knowledge
```

```bash
bash knowledge/_tools/get-opencv.sh
```

```bash
node knowledge/run-examples.mjs
```

The last command runs every `examples/**/*.test.mjs` and writes [`VERIFICATION.md`](VERIFICATION.md). Browser examples use the preinstalled Playwright library with headless Chromium. Shared helpers are in `_tools/`: a static server, the `cvReady` loader, a browser wrapper and a Netlify `_headers` applier.

## Findings the examples proved

These facts were found by running code, and they differ from what an agent might answer from memory.

- **`Mat.clone()` is shallow** on the opencv.js 4.12 and 5.0 npm builds, because Emscripten's own `clone()` overrides OpenCV's. The fix sets `Mat.prototype.clone = mat_clone` in `cvReady`. See `opencv-js-expert/docs/02-cv-mat-and-delete.md`.
- **IndexedDB transactions** survive a microtask but not a macrotask, and in a bubbled `onerror` the `tx.error` is still `null`. Use `event.target.error`. See `indexeddb-expert/docs/03-transactions.md`.
- **opencv.js needs `'unsafe-eval'`** in the worker. Without it the worker dies with an EvalError, so the worker gets its own CSP. See `privacy-security-reviewer/docs/01-csp-page-and-worker.md`.
- **Contrast over photos:** a 35% black dim behind white text over a white photo gives only about 2.4:1, so the minimum dim is 54% for text and the dark glass tint is 72%. See `ui-designer-apple-liquid-glass/docs/01-liquid-glass-and-materials.md`.
- **Worker supervisors must settle once:** `terminate()` can still fire a late `onerror`. See `qa-test-engineer/examples/03-engine-load-failure/`.
- **Netlify `_headers`:** indentation is optional. Netlify's docs say a `netlify.toml` rule for the same path and header wins; the official parser keeps both rules (toml last), so the team keeps all headers in `_headers` only. See `netlify-deploy-engineer/docs/02-headers-file.md` and `examples/01-headers-validate/`.
- **ES modules** fail when served as `text/plain` and don't run from `file://`. See `frontend-engineer/examples/03-module-mime-check/`.

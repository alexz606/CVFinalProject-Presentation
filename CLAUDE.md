# Old Photo Restorer: agent team guide

## The project (fixed decisions)
A browser-only app that restores old photos. The user uploads a photo or takes one with the webcam; the app removes scratches and noise, sharpens, enlarges, and saves every scan in a library that survives a page refresh.
- **OpenCV.js** (OpenCV compiled to **WebAssembly**) does the computer vision, **only inside a Web Worker**.
- **IndexedDB** stores the scan library (image Blobs, settings, history).
- Deployed to **Netlify as a static site**: no servers, no Netlify Functions, no API keys, no third-party requests. Photos never leave the device.
- Research: `docs/README.md` (index) and `docs/01`–`05`. Team design: `docs/expert-roster.md`.

## The team
12 project subagents in `.claude/agents/`. Each one preloads its skills from `.claude/skills/<skill>/SKILL.md` through its `skills:` field (49 skills; each skill's `metadata` names its owner and the agents that share it). Each agent has a first name, a personality and a `model:` chosen for its job: see `docs/agent-brains.md`. Each agent has a first name, a personality and a `model:` chosen for its job: see `docs/agent-brains.md`. Each agent has a first name, a personality and a `model:` chosen for its job: see `docs/agent-brains.md`.

| Agent | Name, model | Role |
|---|---|---|
| `orchestrator` | **Juno**, opus | **Juno**, opus | **Juno**, opus | Tech lead: plans, runs experts in parallel, routes hand-offs, reviews, integrates, gates phases |
| `meta-agent` | **Mira**, sonnet | **Mira**, sonnet | **Mira**, sonnet | Maintains the agents and skills themselves; retrospectives |
| `opencv-js-expert` | **Iris**, opus | **Iris**, opus | **Iris**, opus | Restoration pipeline, contours/perspective, OpenCV.js API |
| `webassembly-expert` | **Otto**, opus | **Otto**, opus | **Otto**, opus | opencv.js loading, worker runtime, Wasm memory, builds, profiling |
| `indexeddb-expert` | **Archie**, sonnet | **Archie**, sonnet | **Archie**, sonnet | Scan library schema, migrations, transactions, quota, export |
| `ui-designer-apple-liquid-glass` | **Sable**, sonnet | **Sable**, sonnet | **Sable**, sonnet | Liquid Glass visual language, design tokens |
| `ux-designer-apple-hig` | **Wren**, sonnet | **Wren**, sonnet | **Wren**, sonnet | Flows, states, Apple HIG, accessibility, usability |
| `frontend-engineer` | **Theo**, sonnet | **Theo**, sonnet | **Theo**, sonnet | Static HTML/CSS/JS app, input, camera, mobile, offline |
| `qa-test-engineer` | **Quinn**, sonnet | **Quinn**, sonnet | **Quinn**, sonnet | Unit, e2e, failure-mode, image-quality, cross-browser tests |
| `netlify-deploy-engineer` | **Dash**, haiku | **Dash**, haiku | **Dash**, haiku | Netlify deploys, `_headers`, CI |
| `privacy-security-reviewer` | **Ward**, sonnet | **Ward**, sonnet | **Ward**, sonnet | CSP, privacy, licences |
| `technical-writer` | **Paige**, sonnet | **Paige**, sonnet | **Paige**, sonnet | Docs, Help page, presentation |

## How the team works
- **The orchestrator runs the experts in parallel.** It splits work into tasks with one owner each and launches every task whose dependencies are met **in the same message** (several Agent calls at once). It waits for the batch, then starts the next batch.
- **Agents hand work to each other through the orchestrator.** Experts have no `Agent` tool and never call each other. Each expert ends its reply with a `HANDOFF` block (`status`, `summary`, `files`, `contracts`, `checks`, `next`, `questions`). The orchestrator reads `next:` and starts that agent with a self-contained prompt (task, file paths, contract, the previous summary), because each subagent starts with a fresh context.
- **Contracts before code**, in `docs/contracts/`: `worker-protocol.md` (webassembly-expert), `storage-api.md` (indexeddb-expert), `design-tokens.md` (Sable), `pipeline-params.md` (opencv-js-expert). Changing a contract is its own task; the orchestrator then updates every consumer.
- **Phase gates**: Design → Build → Test → Deploy (`docs/expert-roster.md` §5). QA and the privacy reviewer sign off before a production deploy.

## How to start it
- Whole session as the lead: `claude --agent orchestrator` (its `Agent` tool can spawn every expert).
- Or, from a normal session: "Use the orchestrator subagent to …". Nesting is allowed (default up to 3 layers), so the orchestrator can still spawn the experts.
- A single expert for a narrow task: "Use the indexeddb-expert subagent to …".
- Subagents run in the background by default. At least 20 can run at once.

## Rules for everyone
- **Before you answer**, read every file in `knowledge/<agent-name>/` (sourced `docs/` and tested `examples/`) and prefer it over memory. `knowledge/README.md` indexes it; `node knowledge/run-examples.mjs` re-runs every example.
- Never call `cv.*` on the main thread; never write a bare `await cv` (use `cvReady()`); delete every `cv.Mat` in `finally`.
- Save each scan in one IndexedDB `readwrite` transaction; always handle `onversionchange` and `onblocked`.
- `immutable` caching only for version-named files; opencv.js is self-hosted at `public/vendor/opencv-<version>.js`.
- Mark unverified facts **[verify]**. Don't invent API behaviour.
- After editing any agent, skill or the roster, run `python3 scripts/validate_team.py` (checks frontmatter, skills wiring and roster consistency).

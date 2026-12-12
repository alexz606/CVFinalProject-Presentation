# Build log: Old Photo Restorer v1

A record of how v1 was built: who did each task, every hand-off and peer review, what was verified, and what is still open. Written by Juno (orchestrator).

## How the work was actually run (read this first)

The build ran in four rounds.

1. **First build, one agent (commit `0e705eb`).** The orchestrator subagent was started without the `Agent` tool, so it could not start experts. It built the whole app itself, playing each expert's role in turn (reading that expert's `knowledge/` folder and following its skills and contracts). Its "reviews" were checklists it ran on its own work, so they were **not independent**. Its original task table is kept below, under "Round 1".
2. **Independent peer reviews (8 experts in parallel).** The lead session then started the real expert subagents. Each reviewed **another expert's** work, read-only, and reported findings with a severity.
3. **Fix batches.** Every finding went to the expert who owns the file. Experts whose files did not overlap ran in parallel. Each expert ended with a `HANDOFF` block, and the orchestrator passed its `next:` items to the next owner with a self-contained prompt.
4. **Re-reviews and sign-offs.** The original reviewers re-checked the fixed code, again in parallel and read-only. Two new rounds of small fixes followed. QA (Quinn) and privacy (Ward) gave the release sign-offs on the final commit.

Experts never called each other. Every hand-off went through the orchestrator.

## Round 2: independent peer reviews

| Reviewer | Reviewed (author) | Main findings |
|---|---|---|
| Otto (webassembly-expert) | `pipeline.js` (Iris) | no FSRCNN-to-Lanczos fallback; page params could override tuned values; a stale `data32S` heap view; a `roi`/`blob` leak if `blobFromImage` throws; leak tests missed paths; no enlarge progress |
| Iris (opencv-js-expert) | worker, engine, evaluation (Otto, Quinn) | Lost Cyclist explanation wrong (real cause: one blob covering 58.5% of the frame); Photo 11 mislabelled; Photo 7 explanation half right; `sr:true` reported without a working forward pass; Cancel during loading and concurrent jobs; no recycle after an error; no buffer size check |
| Archie (indexeddb-expert) | storage tests (Quinn) | mutation testing: a split-transaction save passed; weak two-tab reset test; no-op upgrade test; thin Blob checks; no VersionError, quota or onclose tests |
| Quinn (qa-test-engineer) | `storage.js` (Archie) | async rejection, closed-handle tracking, cancellable reset; contract out of date |
| Wren (ux-designer-apple-hig) | built screens (Theo, Sable) | file-picker focus ring; focus lost on Restore; Delete without confirmation; sticky toolbar covering photos on phones; jargon in status text |
| Sable (ui-designer-apple-liquid-glass) | markup and screenshots (Theo) | glass tokens; contrast of labels over photos; mobile toolbar; reduced motion; forced-colors |
| Ward (privacy-security-reviewer) | headers, egress, camera, licences | duplicated CSP on some paths; camera not stopped on `pagehide` or on a late `getUserMedia` result; notices provenance |
| Paige (technical-writer) | README, Resources, How it works | missing `check-headers.mjs`; a damaged photo described as "a person"; Resources gaps; OpenCV 4.13 vs 4.12 |

## Round 3: fix batches and hand-offs

| Owner | Fix | Handed to |
|---|---|---|
| Wren | `docs/ux-flow.md`: decisions, a state table with focus and live text | Theo, Sable |
| Paige | Resources tools and guide labels, notices table, FSRCNN provenance | Ward |
| Archie | `storage.js`: always reject, `isOpen`, cancellable reset; contract matches v1 | Theo (storage guard), Quinn (tests) |
| Sable | glass tokens, contrast, forced-colors, reduced motion, compare handle, phone layout | Theo |
| Dash | one page-CSP rule pair, `scripts/check-headers.mjs` with a live `--url` mode | Ward, Paige |
| Theo | storage guard and Reload banner, focus rules, delete confirmation, draggable compare, plain status text, camera always stopped | Quinn |
| Otto | worker: param sanitizing, buffer check, SR self-test, Cancel while loading, busy guard, recycle on error or heap limit, liveness timeout with heartbeat; `result.srError` | Theo (BusyError, TimeoutError) |
| Iris | pipeline: FSRCNN-to-Lanczos fallback, user params only, giant-component handling (split mode measured worse, so off), safe heap views, tile cleanup, per-row progress | Otto (worker), Quinn (evaluation) |
| Quinn | e2e rewritten; Photo 11 relabelled with history kept; per-photo margins, fragile flags, browser decoder check. New tests found **BUG-1** (two live regions) and **BUG-2** (a synchronous `put` throw was not atomic) | Theo (BUG-1), Archie (BUG-2), Paige (numbers) |
| Theo, Archie | BUG-1: one live region with a queued `announce()`; BUG-2: `tx.abort()` on a synchronous throw | Quinn |
| Paige | How it works rewritten from `evaluation.json`; README | Iris, Wren, Sable (re-review) |

## Round 4: re-reviews, follow-up fixes and sign-offs

| Re-reviewer | Verdict | New findings, and who fixed them |
|---|---|---|
| Sable | reject, then accept | the new table made How it works 605 px wide on a 390 px phone. Sable: `.page > * { min-width: 0 }` and a focus ring for table scrollers |
| Ward | **sign-off: yes** | info only: `rel` on one How it works link (Paige) |
| Dash | not deploy-ready, then fixed | no CI gate before Netlify auto-publishes `main`. Dash: `.github/workflows/ci.yml` and `engines`. Paige: README with branch protection, a prominent drag-and-drop header warning, the CLI link step |
| Iris | accept | fragile definition missed 0-mark photos (Quinn: rule now `marksToFlip === 1` or margin under 10%, 11 photos); text fixes (Paige); contract strictness (Iris), which led Otto to make `sharpen` a strict number |
| Wren | accept | "Stopped" announced 6 s late, camera-denied preview, toast reachability (Theo); Details chevron, toast position (Sable); spec updates (Wren) |
| Otto | accept | progress-callback errors were treated as SR failures; no regression test for stale heap views (Iris: both fixed, each new test fails on its mutation) |
| Archie | accept (all 6 mutations killed) | no onclose test, a test that could hang, a stubbed quota test (Quinn: real unexpected-close and CDP quota tests, timeouts); contract sentence on synchronous throws (Archie). QA then found the close banner blamed "another tab" (Theo, orchestrator) |
| Quinn | **QA sign-off: yes** on `18c117d`; final gate on the last commit below | none |

Decisions the orchestrator made along the way:
- tuned detector values stay internal;
- Photo 11 is relabelled;
- presets are deferred from v1;
- `splitLevels` stays 0;
- slider Home is the ARIA minimum;
- the DB-gone banner leaves focus where it is;
- `sharpen` is tightened in code rather than loosening the protocol;
- FSRCNN stays the default on phones (it is off the main thread, cancellable, and "Enlarge 2×" can be turned off).

## Round 1: the single-agent first build (kept for the record)

| # | Role played | What was done |
|---|---|---|
| D1 | opencv-js-expert | Probed the 4.12 build: `cv.dnn` present, no `dnn_superres` or `fastNlMeansDenoising`. FSRCNN x2 `.pb` needed one attribute renamed (`block_size` to `blocksize`). PSNR on 3 test photos: FSRCNN 22.92 / 24.67 / 29.74 dB vs Lanczos 22.06 / 24.13 / 27.99 dB |
| D7 | qa-test-engineer | Labelled the 20 `test_set/` photos by eye before writing the detector |
| D2–D6 | contract owners, ux | Froze the four contracts and the flow tables |
| B1–B9 | each owner | Pipeline, worker, storage, app shell, styles, evaluation script, pages, `netlify.toml`, CSP and notices |
| T1, R1 | qa, writer | Two synthetic sample photos, test suites, README |

## Verification (final commit)

Final gate by Quinn on `7cae905` (QA sign-off: yes), with Ward's privacy sign-off and Wren's UX sign-off on the same commit:
- `npm run test:unit`: 69/69 pass.
- `npm run test:e2e`: 37/37 pass, run twice, no flaky tests (headless Chromium, `public/` served with the `netlify.toml` headers).
- `npm run check:headers`: 10/10.
- `node knowledge/run-examples.mjs`: 32/32. `python3 scripts/validate_team.py`: OK (12 agents, 49 skills). Docs linter: OK (119 files).
- Exploratory pass on a `git archive` copy: both samples restore and save; Cancel to "Stopped" in 32 ms; camera denied hides the preview and Capture; the library survives a reload; Download works; How it works lists 11 fragile photos with no overflow at 390 px; 0 console errors.
- Confusion table (20 photos, positive = damaged): TP 6, FP 5, FN 1, TN 8; accuracy 0.70, precision 0.545, recall 0.857. Not held-out.
- Only CI and documentation changed after `7cae905` (Playwright pinned to 1.63.0 in CI; toast wording in `ux-flow.md`; this log).

## Open items
1. No real Netlify deploy was made from here. After the first deploy, run `node scripts/check-headers.mjs --url https://<site>` to confirm the `/:page` CSP rule on Netlify's CDN **[verify]**.
2. The detector is weak (precision 0.545), its thresholds were tuned on the same 20 photos, and 11 of the 20 decisions would flip with one mark. A labelled held-out set is the next step.
3. "The guide" in the brief is ambiguous; both guides are linked on Resources.
4. FSRCNN takes about 10 s for a 1200 px photo on a desktop CPU; phones will be slower. Lanczos on phones is an open product decision.
5. Presets ("Gentle", "Strong") are deferred from v1.
6. CI has no lint step (no JavaScript linter is set up; the docs linter runs locally).
7. Branch protection on `main` and Netlify's auto-publish setting are the repo owner's to set (README, Git-based deploy step 5).

# Retrospective: building the knowledge folders

Date: 2026-12-11. Phase: Design (knowledge base). Facilitator: meta-agent.

Each row is one finding. **Proof** is a file that exists and shows the fix working; a finding with no proof is not closed.

| Signal | Cause | Fix | Owner | Proof |
|---|---|---|---|---|
| QA fixture's "damaged" image equalled the ground truth | `Mat.clone()` is shallow on opencv.js 4.12 npm builds; memory said it was deep | `cvReady` restores `mat_clone`; note added | opencv-js-expert | knowledge/opencv-js-expert/examples/01-load-and-mat-lifecycle |
| Save promise rejected with `null` | read `tx.error` in a bubbled `onerror` | use `event.target.error`; documented in the transactions note | indexeddb-expert | knowledge/indexeddb-expert/examples/02-atomic-save-and-rollback |
| A 35% dim gave 2.44:1 behind white text | contrast guessed, not computed | contrast tokens computed with the WCAG formula; 54% / 72% | ui-designer-apple-liquid-glass | knowledge/ui-designer-apple-liquid-glass/examples/01-tokens-contrast |
| Worker died with EvalError under the page CSP | opencv.js needs `'unsafe-eval'` in the worker | separate worker CSP in `_headers` | privacy-security-reviewer | knowledge/privacy-security-reviewer/examples/01-csp-page-and-worker |
| Load-timeout test failed twice | the supervisor could settle twice after `terminate()` | settle-once flag, handlers bound to one worker | qa-test-engineer | knowledge/qa-test-engineer/examples/03-engine-load-failure |
| All opencv examples crashed after adding `knowledge/package.json` | `"type":"module"` made Node load opencv.js as an ES module | `.cache/package.json` marks the folder CommonJS; `loadCv` explains if it is missing | webassembly-expert | knowledge/_tools/get-opencv.sh |
| Agents answered from memory | no sourced reference per agent | "Before you answer" section + knowledge folders; lint enforces it | meta-agent | knowledge/meta-agent/examples/01-team-lint |

## Actions for the next phase
- Every new fact an expert relies on goes into its knowledge folder with a source link and, where possible, a runnable example.
- Run `node knowledge/run-examples.mjs` before each phase gate.

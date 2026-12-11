# Docs set for this project

> **Sources:** the project decisions in `CLAUDE.md` and `docs/expert-roster.md`; the facts each document needs are in the other agents' knowledge folders (linked below).
> **Retrieved:** 2026-12-11.

| Document | Audience | Facts come from | Example |
|---|---|---|---|
| In-app **Help** (`public/help.html`) | people using the app | `knowledge/indexeddb-expert/docs/07-chrome-devtools-indexeddb.md`, `knowledge/indexeddb-expert/docs/06-storage-quotas-persistence.md`, `knowledge/ux-designer-apple-hig/docs/04-privacy-and-camera-permission.md` | `../examples/02-help-troubleshooting/` |
| `docs/contracts/*.md` | the agent team | each contract's owner | `../examples/03-contract-and-demo/worker-protocol.md` |
| README, deploy notes | developers | `knowledge/netlify-deploy-engineer/docs/` | n/a |
| Final presentation + live demo script | class / examiners | `docs/README.md`, QA quality numbers | `../examples/03-contract-and-demo/demo-script.md` |

Rules (*Note (ours)*):
- A contract states message names, fields, types, errors and timeouts in **tables**, with one example per message. Every row is testable.
- A demo script has timings, an exact click path, a fallback for each risky step (camera, slow device), and the numbers to quote.

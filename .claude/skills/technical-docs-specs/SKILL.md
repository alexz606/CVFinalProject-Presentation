---
name: technical-docs-specs
description: "Write clear technical specs, contracts and docs in docs/: short sections, tables, exact names and testable statements. Use when writing or updating any document in docs/."
metadata:
  roster-id: A5
  owner: technical-writer
  shared-by: [orchestrator, meta-agent, ux-designer-apple-hig, ui-designer-apple-liquid-glass]
---
# Technical docs & specs

- One topic per file. Start with a 1–2 sentence summary, then details.
- Contracts live in `docs/contracts/`: `worker-protocol.md`, `storage-api.md`, `design-tokens.md`.
  Each lists exact message/field/function names, types, and error cases.
- Prefer tables for APIs and states. Use code blocks for exact names and snippets.
- Every claim must be testable or linked to a source (`docs/01`–`05` hold the research).
- Mark unverified facts **[verify]**. Never invent API behaviour.
- Update `docs/README.md`'s index when adding a file.

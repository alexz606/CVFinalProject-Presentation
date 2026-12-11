# The HANDOFF block and phase gates

> **Source:** this project, `CLAUDE.md` and `docs/expert-roster.md` §5 (our own design, not an official doc). The context rules it relies on are quoted in `01` and `02`.
> **Retrieved:** 2026-12-11.

## The block every expert ends with
This is the exact format in every `.claude/agents/*.md` file:
```text
HANDOFF
status: done | blocked | needs-review
summary: <1–3 sentences>
files: <paths changed or created>
contracts: <contract files read/changed, or none>
checks: <commands/tests run and their results>
next: <agent-id: what they should do> (one per line, or none)
questions: <open decisions for the orchestrator, or none>
```

## Routing rules
- `status: blocked` → don't route `next:`; answer `questions:` first.
- `next:` must name an agent in `.claude/agents/`; anything else is an error.
- `contracts:` changed → every consumer of that contract gets a follow-up task.
- `checks:` empty on a code change → send back; nothing merges untested.

## Phase gates (Design → Build → Test → Deploy)
Each gate passes only when its exit items hold, for example the Test gate is "Unit + e2e green, no heap growth across 20 runs, refresh-persistence proven, a11y AA" (`docs/expert-roster.md` §5), and "QA and the privacy reviewer sign off before a production deploy" (`CLAUDE.md`). The orchestrator writes the gate decision down.

# CLAUDE.md and memory

> **Source (official):** https://code.claude.com/docs/en/memory
> **Read from:** https://code.claude.com/docs/en/memory.md (the Markdown version code.claude.com serves)
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/` or by `scripts/validate_team.py`.

## Verbatim
- "Claude treats CLAUDE.md files and auto memory as context. They aren't enforced configuration. To block an action regardless of what Claude decides, use a PreToolUse hook instead."
- "**Size**: target under 200 lines per CLAUDE.md file. Longer files consume more context and reduce adherence. Move instructions that matter for only part of the codebase into path-scoped rules."
- Auto memory: "the first 200 lines or 25KB of `MEMORY.md`, whichever comes first, load at session start."

## For this team (*Note (ours)*)
- `CLAUDE.md` holds the fixed decisions, the team table, how the team works and the rules for everyone. Keep it under 200 lines (it's ~45). Details belong in `docs/` and `knowledge/`.
- Hard rules that must never be broken (no `cv.*` on the main thread, no third-party requests) are also **tested** (QA and privacy examples), because CLAUDE.md is advice, not enforcement.

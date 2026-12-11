# Example 02: route a HANDOFF

**What good looks like** (`../../docs/03-handoff-and-phase-gates.md`)
- Parse the expert's HANDOFF block, which uses the exact format in `.claude/agents/*.md` (one `next:` per line).
- Build a **self-contained** prompt for each next agent: the task, "read `knowledge/<agent>/` first", the previous summary, files, contracts and checks. The next agent doesn't inherit the lead's conversation.
- Never route a hand-off that is blocked, has open questions, changed code without checks, or names an agent that doesn't exist.

Files: `handoff.mjs`, `handoff.test.mjs` (3 tests).

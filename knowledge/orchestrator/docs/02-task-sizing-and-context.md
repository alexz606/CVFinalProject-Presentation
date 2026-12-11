# Task sizing, file ownership and context for each expert

> **Source (official):** https://code.claude.com/docs/en/agent-teams
> **Read from:** https://code.claude.com/docs/en/agent-teams.md (the Markdown version code.claude.com serves)
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each proved by `../examples/`.

Agent teams are a separate feature from subagents, but their advice on splitting work applies directly to our orchestrator.

## Verbatim
- "Teammates load project context automatically, including CLAUDE.md, MCP servers, and skills, but they don't inherit the lead's conversation history. … Include task-specific details in the spawn prompt"
- "Start with 3-5 teammates for most workflows. This balances parallel work with manageable coordination."
- "Having 5-6 tasks per teammate keeps everyone productive and lets the lead reassign work if someone gets stuck."
- Task size, "Just right": "self-contained units that produce a clear deliverable, such as a function, a test file, or a review"
- "Two teammates editing the same file leads to overwrites. Break the work so each teammate owns a different set of files."

## For this team (*Note (ours)*)
- A subagent prompt from the orchestrator is **self-contained**: task, acceptance criteria, file paths it owns, the contract (`docs/contracts/...`), the previous agent's HANDOFF summary, and "Read `knowledge/<agent>/` first".
- Shared files (contracts) are changed by their owner in a task of its own, never as a side effect.
- `../examples/02-handoff-router/` builds such prompts from a HANDOFF block and rejects incomplete ones.

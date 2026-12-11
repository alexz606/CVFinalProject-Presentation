# Retrospectives and keeping the team healthy

> **Sources:** `01-subagent-files.md`, `02-skills.md` (official Claude Code docs, quoted); Claude Code best practices https://code.claude.com/docs/en/best-practices (read from https://code.claude.com/docs/en/best-practices.md).
> **Retrieved:** 2026-12-11.

## What to look at after each phase (*Note (ours)*)
| Signal | Likely cause | Fix (one owner: meta-agent) |
|---|---|---|
| An expert answered from memory and was wrong | knowledge folder missing the fact | add a sourced note + example to `knowledge/<agent>/`; keep "Before you answer" |
| Two agents edited the same file | task split by topic, not by file | orchestrator splits by file ownership (agent-teams: "Break the work so each teammate owns a different set of files.") |
| A HANDOFF lacked `next:` or `contracts:` | prompt drift | restate the HANDOFF block in the agent's body; validator checks it exists |
| The same review comment appears 3 times | missing rule | turn it into a test or linter rule (see the technical writer's docs linter) |
| Descriptions getting long | scope creep | shorten: the combined descriptions over 15,000 tokens trigger a startup warning |

The worked retrospective in `../examples/02-retrospective/` uses this table on the real findings from building this knowledge base.

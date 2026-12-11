---
name: agent-design
description: "Create, tune and audit Claude Code subagents (.claude/agents/*.md) and skills (.claude/skills/*/SKILL.md) for this team: frontmatter, prompts, skills wiring, tool limits and hand-off contracts. Use when an agent misbehaves, a gap appears in the roster, or a retrospective is due."
metadata:
  roster-id: A2
  owner: meta-agent
  shared-by: [orchestrator]
---
# Agent design (Claude Code subagents + skills)

Subagent file `.claude/agents/<name>.md`:
- Required frontmatter: `name` (no `:`), `description` (when to delegate).
- Used here: `tools`, `skills` (preloads full SKILL.md content, max 32), `color`.
- Field names are exact and camelCase; unknown fields are silently ignored.
- Experts must **not** have the `Agent` tool, so all hand-offs go through the orchestrator.

Skill file `.claude/skills/<name>/SKILL.md`:
- `description` first sentence = key use case (description + when_to_use is truncated at 1,536 chars).
- Never set `disable-model-invocation: true` on a skill an agent preloads (it can't be preloaded).
- Keep the body short and imperative. Move long reference material to supporting files.
- `metadata` records `roster-id`, `owner`, `shared-by`; keep it in sync with `docs/expert-roster.md`.

After any change run `python3 scripts/validate_team.py` (checks YAML, names, skill wiring, roster matrix).

Retrospective after each phase: which delegations failed or bounced? Tighten the descriptions,
add or split skills, and record the change in `docs/expert-roster.md`.

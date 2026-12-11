# Subagent files: frontmatter and tools

> **Source (official):** https://code.claude.com/docs/en/sub-agents
> **Read from:** https://code.claude.com/docs/en/sub-agents.md (the Markdown version code.claude.com serves)
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/` or by `scripts/validate_team.py`.

## Verbatim
- "Each subagent runs in its own context window with a custom system prompt, specific tool access, and your permission rules."
- "Claude uses each subagent's description to decide when to delegate tasks. When you create a subagent, write a clear description so Claude knows when to use it." "Those descriptions take up context, so keep them short. When the combined descriptions of your subagents, except the built-in ones, exceed 15,000 tokens, Claude Code shows a warning at startup."
- "Configure a subagent with YAML frontmatter between `---` markers at the top of its file, and write its system prompt as Markdown after the closing `---`. Only `name` and `description` are required."
- `name`: "Unique identifier of at most 256 characters, such as `code-reviewer` or `reviewer-v2`. … The filename doesn't have to match. Names can't contain `:`."
- `tools`: "Tools the subagent can use, as a comma-separated string such as `Read, Grep, Bash` or a YAML list. Inherits every tool available to subagents if omitted."
- `disallowedTools`: "Tools to deny, removed from inherited or specified list."
- `skills`: "Skills to preload into the subagent's context at startup. The full skill content is injected, not only the description. Subagents can still invoke unlisted project, user, and plugin skills through the Skill tool."
- "You can't preload skills that set `disable-model-invocation: true`, since preloading draws from the same set of skills Claude can invoke."
- "Project subagents are discovered by walking up from the current working directory, so every `.claude/agents/` between there and the repository root is scanned."
- "In a subagent definition, listing `Agent` in `tools` lets that subagent spawn subagents of its own while the depth limit allows it, but any type list inside the parentheses is ignored."

## Rules for this team (*Note (ours)*, enforced by `scripts/validate_team.py`)
- Experts list `tools` **without** `Agent`, so they cannot spawn agents; only `orchestrator` has `Agent`. Hand-offs go through the orchestrator.
- Every skill an agent lists exists in `.claude/skills/<name>/SKILL.md`, isn't `disable-model-invocation`, and names that agent in its `metadata` (`owner` / `shared-by`).
- Each agent has a "## Before you answer" section pointing at `knowledge/<name>/`.
- After any edit to an agent, skill or the roster: `python3 scripts/validate_team.py`.

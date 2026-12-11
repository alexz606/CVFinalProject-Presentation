# Skills: SKILL.md format and invocation

> **Source (official):** https://code.claude.com/docs/en/skills
> **Read from:** https://code.claude.com/docs/en/skills.md (the Markdown version code.claude.com serves)
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/` or by `scripts/validate_team.py`.

## Frontmatter (verbatim, from the reference table)
- `name`: "Command name shown in the `/` menu. Defaults to the directory name."
- `description` (Recommended): "What the skill does and when to use it. Claude uses this to decide when to apply the skill. If omitted, uses the first non-empty line of the markdown content. Put the key use case first: the combined `description` and `when_to_use` text is truncated at 1,536 characters."
- `disable-model-invocation`: "Set to `true` to prevent Claude from automatically loading this skill. Use for workflows you want to trigger manually with `/name`. Also prevents the skill from being preloaded into subagents."
- `allowed-tools`: "Tools Claude can temporarily use without asking permission once this skill is invoked."
- `metadata`: "Free-form YAML map for your own key-value data … Claude Code doesn't act on its contents, and drops a value that isn't a map."

## For this team (*Note (ours)*)
- Each of the 49 skills lives at `.claude/skills/<kebab-name>/SKILL.md` with `name`, `description` (use case first, well under 1,536 characters) and `metadata: { roster-id, owner, shared-by }`. The validator cross-checks `metadata` against each agent's `skills:`.
- No team skill sets `disable-model-invocation`, because every skill must be preloadable.
- Skills hold **how-to procedure**; `knowledge/<agent>/` holds **sourced facts and proven examples**. A skill should point to the knowledge files rather than copy them.

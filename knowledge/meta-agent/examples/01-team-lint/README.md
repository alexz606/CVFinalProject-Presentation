# Example 01: lint the agent team

**What good looks like** (`../../docs/01-subagent-files.md`, `../../docs/02-skills.md`)
- Every rule in the docs becomes a check, and every check has a fixture that breaks it: `fixtures/good` passes, `fixtures/bad` trips each documented mistake once.
- The same linter runs on the **real** `.claude/` folder, so the team can't drift (it also proves every agent has a "## Before you answer" section pointing at its own knowledge folder).

Files: `team-lint.mjs` (Node + `yaml`), `team-lint.test.mjs` (3 tests), `fixtures/`. The Python `scripts/validate_team.py` checks the roster on top of this.

**Caught while writing it:** an empty `manual-only/` folder left in the good fixture showed as "missing SKILL.md". A skill folder without `SKILL.md` is a real mistake, so the linter keeps reporting it.

# Example 01: a docs linter that enforces the style guide

**What good looks like** (`../../docs/01-writing-style.md`, `../../docs/02-github-markdown.md`)
- Style rules a reviewer would otherwise repeat are **checked by a script**: one `#` title; no skipped levels; no single subsections; no bumping heads; at most two alerts and never back to back; no `click here` / `see above`; closed code fences.
- Every relative link resolves, and every `#anchor` exists, using **GitHub's anchor rules** (lower-case, spaces → `-`, punctuation and markup removed, `-1`/`-2` for duplicates).

Files: `lint-docs.mjs` (CLI: `node lint-docs.mjs knowledge docs CLAUDE.md`), `fixtures/bad.md`, `lint.test.mjs`.

The tests prove: the slug function matches GitHub's documented rules; each rule fires on the bad fixture; every Markdown file in `knowledge/`, `docs/` and `CLAUDE.md` passes. Getting there meant fixing 6 real issues in `docs/`: five single subsections, and one `see above` in a table.

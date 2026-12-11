---
name: git-github-workflow
description: "Git and GitHub workflow for this repo: branches, small commits, pull requests, and merging to main. Use when committing, branching or preparing a merge."
metadata:
  roster-id: A4
  owner: orchestrator
  shared-by: [meta-agent, netlify-deploy-engineer, frontend-engineer, technical-writer]
---
# Git / GitHub workflow

- `main` is deployable: Netlify builds production from it.
- Work on `feat/<topic>` or `fix/<topic>` branches. One concern per commit, with an imperative subject (≤ 72 chars).
- Never commit secrets, `.env`, `node_modules/`, or large test outputs. Vendored `public/vendor/opencv-*.js` **is** committed (pinned engine).
- Before a merge: unit + e2e tests green, and the CI workflow passes.
- Deploy previews are separate origins (empty IndexedDB). Use them for UI review, not for library tests.

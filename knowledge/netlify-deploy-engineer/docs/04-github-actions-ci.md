# CI on GitHub Actions

> **Source (official):** GitHub Docs: Workflow syntax https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax and Building and testing Node.js https://docs.github.com/en/actions/tutorials/build-and-test-code/nodejs
> **Read from:** https://github.com/github/docs (content/actions/…/workflow-syntax.md and …/nodejs.md)
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- "The easiest way to specify a Node.js version is by using the `setup-node` action provided by GitHub."
- The Node.js guide's workflow uses `actions/checkout`, `actions/setup-node` with `cache: 'npm'`, then `npm ci`, `npm run build --if-present`, `npm test`. (In the docs source the action versions come from reusables; at retrieval they rendered as `actions/checkout@v6` and `actions/setup-node@v7` [verify current majors].)
- `on.<pull_request|pull_request_target>.<branches|branches-ignore>` filters which branches trigger the workflow.

## Our workflow (*Note (ours)*, parsed and checked in `../examples/02-ci-workflow-check/`)
- Triggers: `push` to `main` and every `pull_request` to `main`.
- Jobs: `unit` (node --test with opencv.js), `e2e` (Playwright, Chromium), `headers` (validate `public/_headers` with `@netlify/headers-parser`). Each has `timeout-minutes`, so a hung test can't block for 6 h.
- Deploys are **not** in CI. Netlify builds from Git, and production publish is a manual, gated step (QA + privacy sign-off).

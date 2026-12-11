# Example 02: a CI workflow that tests everything and deploys nothing

**What good looks like** (`../../docs/04-github-actions-ci.md`)
- Runs on push to `main` and on every pull request. The token is read-only (`permissions: contents: read`).
- `actions/checkout` + `actions/setup-node` with `cache: 'npm'` + `npm ci`, as in GitHub's Node.js guide.
- Three jobs: unit (Node + the shipped opencv.js), headers (the `_headers` validator from example 01), e2e (Playwright Chromium). Every job has `timeout-minutes`.
- No `secrets.*`, no `netlify deploy`: Netlify builds from Git, and production publish is a gated manual step.

Files: `ci.yml` (copy to `.github/workflows/ci.yml`), `ci-workflow.test.mjs` (parses the YAML with the `yaml` package and checks the rules; also proves the checker catches a risky variant).
Action major versions (`@v6`, `@v7`) are what the GitHub docs rendered at retrieval [verify current majors before use].

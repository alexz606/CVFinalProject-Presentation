---
name: github-actions-ci
description: "Continuous integration on GitHub Actions: install, lint, Node unit tests, Playwright e2e on every push and PR, blocking merges to main on failure. Use when editing .github/workflows or the test commands."
metadata:
  roster-id: H3
  owner: netlify-deploy-engineer
  shared-by: [qa-test-engineer]
---
# GitHub Actions CI

- `.github/workflows/ci.yml` on `push` and `pull_request`: checkout → setup-node (LTS, npm cache) → `npm ci` → `npm run lint` → `npm test` → `npx playwright install --with-deps chromium` → `npx playwright test --trace off`.
- Upload the Playwright report as an artifact on failure.
- Protect `main`: require CI green. Netlify deploys from `main` after the merge.
- No secrets are needed (static site). Never add API keys.

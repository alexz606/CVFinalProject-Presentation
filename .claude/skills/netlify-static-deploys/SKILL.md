---
name: netlify-static-deploys
description: "Deploy the app to Netlify as a static site: netlify.toml publish dir, Git-based and CLI deploys, deploy previews as separate origins, production release and rollback. Use for any deploy or hosting change."
metadata:
  roster-id: H1
  owner: netlify-deploy-engineer
  shared-by: [orchestrator]
---
# Netlify static deploys

- `netlify.toml`: `[build] publish = "public"` (no build command unless a bundler is approved). No Functions, no env secrets.
- Git deploys: `main` → production; branches/PRs → deploy previews (separate origins, so their IndexedDB is empty).
- CLI: `netlify deploy --dir=public` (draft), `netlify deploy --dir=public --prod`.
- Rollback: publish a previous deploy from the Netlify UI.
- After every production deploy run the header checks (`http-headers-caching` skill) and the smoke test (load, ready, restore one fixture).

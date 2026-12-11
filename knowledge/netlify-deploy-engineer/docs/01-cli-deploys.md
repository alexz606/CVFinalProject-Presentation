# Deploying with the Netlify CLI

> **Source (official):** https://cli.netlify.com/commands/deploy, https://cli.netlify.com/commands/init
> **Read from:** https://github.com/netlify/cli/blob/main/docs/commands/deploy.md, https://github.com/netlify/cli/blob/main/docs/commands/init.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim (deploy.md)
- "Builds your project locally, or on Netlify with --remote, and deploys it to Netlify. Creates a draft deploy by default. Use --prod to deploy directly to your live site."
- Steps include: "Build your project locally (unless --no-build or --remote is specified)" and "Process redirects and headers from netlify.toml or _redirects/_headers files".
- Flags: `dir` "Specify a folder to deploy"; `no-build` "Do not run build command before deploying. Only use this if you have no need for a build or your project has already been built."; `alias` "Specifies the alias for deployment, the string at the beginning of the deploy subdomain. Useful for creating predictable deployment URLs."; `message` "A short message to include in the deploy log"; `json` "Output deployment data as JSON"; `prod-if-unlocked` "Deploy to production if unlocked, create a draft otherwise".
- Examples: `netlify deploy --prod`, `netlify deploy --remote --prod`, `netlify deploy --allow-anonymous --dir ./public --no-build # Deploy without auth`.

## Our deploy (*Note (ours)*)
```toml
# netlify.toml (repo root)
[build]
  publish = "public"      # the static site; no build step
  command = ""            # nothing to build
```
1. Draft: `netlify deploy --dir public --no-build --message "PR 12: compare slider"`. This gives a unique draft URL for QA and privacy sign-off.
2. Production (only after both sign-offs): `netlify deploy --dir public --no-build --prod`.
3. Rollback: publish the previous deploy in the Netlify UI (Deploys → choose → *Publish deploy*) [verify the label].
- A draft URL is a **different origin**, so its IndexedDB library is separate from production's. That's expected; tell testers.

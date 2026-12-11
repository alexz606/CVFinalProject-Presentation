# Where these notes come from (docs.netlify.com was unreachable)

docs.netlify.com could not be reached from the environment that wrote these notes. Instead of paraphrasing from memory, we used Netlify's **own published sources**:
- the Netlify CLI command reference, which the CLI generates from its code: https://github.com/netlify/cli/blob/main/docs/commands/deploy.md and …/init.md (published at https://cli.netlify.com/commands/deploy);
- the source of **`@netlify/headers-parser` 10.1.1** (MIT), the package Netlify's build uses to parse `_headers` and `netlify.toml` headers: https://github.com/netlify/build/tree/main/packages/headers-parser. We **run** it in `../examples/01-headers-validate/`, so every `_headers` rule here is checked by Netlify's own code.

Anything about Netlify's CDN behaviour that these sources don't cover is marked **[verify]**: check it against https://docs.netlify.com/routing/headers/ and https://docs.netlify.com/site-deploys/overview/ before relying on it.

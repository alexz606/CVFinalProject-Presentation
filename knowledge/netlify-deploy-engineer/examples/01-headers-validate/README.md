# Example 01: validate `_headers` with Netlify's own parser

**What good looks like** (`../../docs/02-headers-file.md`, `../../docs/03-caching-and-mime.md`)
- `site/public/_headers` is the single source of headers (no `[[headers]]` in `netlify.toml`).
- `immutable` only on version-named files under `/vendor`; `no-cache` on the app shell and our own JS/CSS.
- Exactly one CSP for the page and exactly one for the worker (the worker's allows `'unsafe-eval'` for opencv.js; the page's never does). `nosniff` everywhere.

Files: `validate-headers.mjs` (runs **`@netlify/headers-parser` 10.1.1**, the parser Netlify's build uses, then applies the project rules above, using the parser's own `forRegExp` path matching); `fixtures/` (broken files); `headers.test.mjs`.
Setup: `npm install --prefix knowledge` (installs the parser).

The tests prove: our file passes; a header before any path and `immutable` on `/js/*` are caught; a CSP on `/*` overlapping the worker rule is caught; for a `netlify.toml` `[[headers]]` entry with the same path and header, the parser keeps **both** rules with the `netlify.toml` one **last**. Per the comment in the parser's `merge.js`, "the one in `netlify.toml` is used". The validator flags the duplicate.
Use it in CI: `node -e "import('./validate-headers.mjs').then(async m => { const r = await m.validateSite({ headersFile: 'public/_headers' }); if (r.problems.length) { console.error(r.problems.join('\n')); process.exit(1); } })"`.

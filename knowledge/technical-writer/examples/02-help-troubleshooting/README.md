# Example 02: a user-facing troubleshooting page

**What good looks like** (`../../docs/01-writing-style.md`, `../../docs/03-docs-set.md`)
- Organised by **symptom**, as the user would describe it. Numbered steps, the safest first, "stop when it works".
- Plain words: no "IndexedDB transaction", "Wasm heap" or "worker". UI names in bold, exactly as they appear.
- One alert, a `CAUTION`, only on the step that deletes data, with the escape route (**Export library**) in it.

Files: `help-troubleshooting.md`, `help.test.mjs`.
The test proves: it passes the docs linter; it has no developer jargon; every Chrome DevTools label also appears in the official-page notes (`knowledge/indexeddb-expert/docs/07-chrome-devtools-indexeddb.md`), and the database name matches the storage code; facts (Safari's 7 days, the ~11 MB engine) agree with the knowledge base.

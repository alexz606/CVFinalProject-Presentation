# Example 02: end-to-end "the library survives a reload"

**What good looks like** (`../../docs/02-playwright-e2e.md`)
- Drive the app like a user: label/role locators, `setInputFiles`, clicks. Wait on visible outcomes (the status text), not on sleeps.
- Persistence is tested by **reloading inside the same context**. A **new context** proves isolation (it starts empty).
- Check the storage itself at the end: no orphan image Blobs after a delete.

Files: `public/index.html` (a tiny app shell; the "restore" is a canvas filter, standing in for the worker), `library-persists.test.mjs`. The storage module is **not copied**: the test serves the IndexedDB expert's `knowledge/indexeddb-expert/examples/_lib/scan-store.js` at `/store.js`, so this e2e test also guards that module.

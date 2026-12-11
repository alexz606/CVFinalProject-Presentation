---
name: devtools-application-panel
description: "Use Chrome DevTools' Application panel to inspect and repair app state: IndexedDB view/refresh/delete record/clear store/delete database, Storage pane usage, simulated quota, Clear site data, service workers. Use when debugging storage or writing user fix-it steps."
metadata:
  roster-id: D7
  owner: indexeddb-expert
  shared-by: [qa-test-engineer, technical-writer, netlify-deploy-engineer]
---
# Chrome DevTools: Application panel

Reference: `docs/05-troubleshooting-hangs-and-devtools.md`.

- **IndexedDB**: expand it → the DB shows origin + **version** → a store shows entries, *Total entries*, *Key generator value* → click a Value cell to expand → click an index to sort.
- Data does **not** live-update: use **Refresh** (store) / **Refresh database**.
- Delete one record: select it → Delete key / **Delete Selected**. Whole store: **Clear object store**. DB: **Delete database**.
- **Storage** pane (older name "Clear storage"): usage, **Simulate custom storage quota** [verify label], **Clear site data** (wipes the library and unregisters service workers).
- **Service workers**: Unregister / Update on reload. Network: Disable cache, Empty cache and hard reload.
- Values can't be edited in the panel. Use the Console or a Snippet.

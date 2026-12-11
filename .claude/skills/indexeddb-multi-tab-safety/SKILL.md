---
name: indexeddb-multi-tab-safety
description: "Prevent blocked IndexedDB upgrades across tabs: db.onversionchange → close(), onblocked banners, onclose reopen, and deleteDatabase blocking. Use for every connection the app opens (page or worker)."
metadata:
  roster-id: D4
  owner: indexeddb-expert
  shared-by: [frontend-engineer, ux-designer-apple-hig]
---
# Multi-tab safety

- Every connection: `db.onversionchange = () => { db.close(); showBanner('A new version is available. Reload this tab.'); }`.
- Every `indexedDB.open`: `req.onblocked = () => showBanner('Close other Old Photo Restorer tabs to finish updating.')`.
- `db.onclose` (unexpected, e.g. site data cleared): drop the cached connection and reopen lazily on the next call.
- `indexedDB.deleteDatabase(name)` can be blocked too. Handle `onblocked` the same way.
- Test: open two tabs, bump the version in one, assert the other closes and the upgrade completes.

---
name: indexeddb-migrations
description: "Version and migrate the IndexedDB database safely: onupgradeneeded with fall-through switch on oldVersion, VersionError handling, and testing upgrades from every old version. Use whenever the schema changes."
metadata:
  roster-id: D2
  owner: indexeddb-expert
  shared-by: [qa-test-engineer]
---
# IndexedDB versioning & migrations

- Versions are integers. Bump `DB_VERSION` only together with a new `case`.
- In `onupgradeneeded` use `switch (e.oldVersion) { case 0: … case 1: … }` with **no breaks**, so any old version climbs to the latest.
- Schema changes are allowed only there. Migrate data via `req.transaction.objectStore(...)`. Never await non-IDB work inside.
- `VersionError` on open = an old cached app vs a newer DB → show "Please reload to update".
- Tests: create a DB at each old version with fixture data, open with the new code, assert the data survived.

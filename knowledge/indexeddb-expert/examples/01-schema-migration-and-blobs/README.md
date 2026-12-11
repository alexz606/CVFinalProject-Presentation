# Example 01: upgrade from an old version, store Blobs, survive a reload

**What good looks like** (`../../docs/01-open-versions-upgradeneeded.md`, `../../docs/04-blobs.md`)
- `onupgradeneeded` uses a **fall-through `switch (oldVersion)`**. Data migrations run on `req.transaction`.
- Images are stored as real `Blob`s in their own store. The `scans` records stay small.
- Opening with an older version rejects with `VersionError`, so the app can say "reload", never hang.

The test (headless Chromium) proves:
1. A v1 database with a scan from the "old app" upgrades to v2: the new index and store exist, and the old record was migrated (`favorite: 0`).
2. A PNG Blob saved, then read after `page.reload()`, is still a `Blob` with type `image/png` and **identical bytes**.
3. The library lists newest first.
4. `open(name, 1)` on a v2 database → `VersionError`.

# Example 03: the blocked upgrade across two tabs

**What good looks like** (`../../docs/05-multi-tab-onblocked-versionchange.md`)
- Every connection sets `db.onversionchange = () => { db.close(); tellUserToReload(); }`.
- Every `open()` handles `onblocked` with a visible "close other tabs" message.

The test opens two pages on the same origin in headless Chromium:
- **BAD:** tab A (old app, v1) has no `onversionchange`. Tab B's `open(v2)` fires `blocked` and **never resolves** (checked for 1.5 s). After tab A closes, the upgrade completes.
- **GOOD:** tab A closes on `versionchange`. Tab B upgrades straight away, with no `blocked`, and tab A knows it must reload.

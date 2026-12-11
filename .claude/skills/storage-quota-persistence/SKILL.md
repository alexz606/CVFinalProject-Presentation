---
name: storage-quota-persistence
description: "Handle browser storage limits: navigator.storage.estimate(), persist(), QuotaExceededError, best-effort eviction (Safari evicts unused sites), private mode, and origin scoping. Use for storage UI, save errors and data-loss risks."
metadata:
  roster-id: D5
  owner: indexeddb-expert
  shared-by: [frontend-engineer, ux-designer-apple-hig, privacy-security-reviewer]
---
# Quota, eviction & persistence

- Chrome: up to ~60 % of disk per origin. Firefox best-effort: min(10 % disk, 10 GiB group). Safari: ~60 % for browser apps, and it evicts sites that aren't used regularly.
- Best-effort data can be evicted (LRU, whole origin). Persistent data is cleared only by the user.
- `navigator.storage.estimate()` → show "x MB used of ~y GB" in Settings.
- `navigator.storage.persist()`: page only (not in workers). Call it after the first saved scan and show the result.
- `QuotaExceededError` → "Storage full: delete or export scans". Keep the unsaved result in memory and offer a download.
- Origins: production, deploy previews and localhost each have their own separate library.

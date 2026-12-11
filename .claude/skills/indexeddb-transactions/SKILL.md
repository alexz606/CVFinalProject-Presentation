---
name: indexeddb-transactions
description: "Use IndexedDB transactions correctly: readonly vs readwrite, auto-commit (no awaits on non-IDB work), atomic multi-store writes, durability strict/relaxed, and resolving on complete with error/abort handling. Use for every read or write."
metadata:
  roster-id: D3
  owner: indexeddb-expert
  shared-by: [frontend-engineer, qa-test-engineer]
---
# IndexedDB transactions

- Make all Blobs **before** opening the transaction. A transaction goes inactive if you return to the event loop without a pending request (`TransactionInactiveError`).
- Save a scan atomically: `db.transaction(['scans','images','history'], 'readwrite', {durability:'strict'})`. Settings writes use `relaxed`.
- Resolve on `tx.oncomplete`. Reject on `tx.onerror` **and** `tx.onabort` (`tx.error`, e.g. `QuotaExceededError`).
- An unhandled request error aborts the whole transaction (default behaviour).
- `readonly` whenever possible. Only one `readwrite` per store at a time.
- Never start saves in `unload`/`beforeunload`.

# Example 02: atomic saves and the transaction lifetime

**What good looks like** (`../../docs/03-transactions.md`)
- One `readwrite` transaction over `['scans','images']`. If any request fails, **everything** rolls back.
- Resolve on `complete`. Reject with `event.target.error`; `tx.error` is still `null` in a bubbled `error` handler (a bug we hit and fixed).
- Finish all non-IDB work **before** opening the transaction.

The test (headless Chromium) proves:
1. A save whose image `add()` hits an existing key fails with `ConstraintError`, and its `scans.put` is rolled back too.
2. The transaction lifetime, measured: after a microtask the transaction is still active; after a macrotask with pending requests → `TransactionInactiveError`; after auto-commit → `InvalidStateError`.

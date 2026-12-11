# Transactions: modes, auto-commit, atomicity, durability

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction, https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/transaction, https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/web/api/idbtransaction/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/idbdatabase/transaction/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/indexeddb_api/using_indexeddb/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Lifetime (verbatim)
- "A transaction alternates between *active* and *inactive* states between event loop tasks. It's active in the task when it was created, and in each task of the requests' `success` or `error` event handlers. It's inactive in all other tasks, in which case placing requests will fail. If no new requests are placed when the transaction is active, and there are no other outstanding requests, the transaction will automatically commit."
- "If you make a transaction and return to the event loop without using it then the transaction will become inactive. … If you start seeing `TRANSACTION_INACTIVE_ERR` error codes then you've messed something up." *(Note (ours): modern browsers name it `TransactionInactiveError`.)*

## Errors roll back everything (verbatim)
"the default behavior of an error is to abort the transaction in which it occurred. Unless you handle the error by first calling `stopPropagation()` on the error event then doing something else, the entire transaction is rolled back." "If you don't handle an error event or if you call `abort()` on the transaction, then the transaction is rolled back and an `abort` event is fired on the transaction. Otherwise, after all pending requests have completed, you'll get a `complete` event."

Failure causes (IDBTransaction): bad requests (e.g. "trying to `add()` the same key twice"), an explicit `abort()`, an uncaught exception in a request handler, an I/O error, a quota error, a user-agent crash.

## Durability (IDBDatabase.transaction options, verbatim)
- `"strict"`: "recommended where the risk of data loss outweighs the impact of its use on performance and power (compared to `relaxed`)."
- `"relaxed"`: "offers better performance than `strict`, and is recommended for ephemeral data such as caches or quickly changing records."
- `"default"`: "The user agent should use its default durability behavior for the storage bucket."

## Rules for this app (*Note (ours)*)
1. **One `readwrite` transaction over `['scans','images']` per save.** Then a scan never exists without its image (atomic; proven in `../examples/02-atomic-save-and-rollback/`).
2. **Do all non-IDB work before opening the transaction.** Encode the PNG, compute the thumbnail, then open the transaction and `put` both records. Measured in Chromium (`../examples/02-atomic-save-and-rollback/`):
   - after `await Promise.resolve()` (a microtask) the transaction is **still active**;
   - after awaiting a macrotask (`setTimeout`, `fetch`, `convertToBlob`) while requests are pending → **`TransactionInactiveError`**;
   - once it has auto-committed → **`InvalidStateError`** ("transaction has finished").
3. Resolve on `tx.oncomplete`, not on the request's `onsuccess`. Reject on `tx.onerror` with **`event.target.error`**, because the request error bubbles *before* the abort and `tx.error` is still `null` at that moment (verified). Reject on `tx.onabort` with `tx.error`.
4. Use `durability: 'strict'` for user scans and `'relaxed'` for history/thumbnail caches.

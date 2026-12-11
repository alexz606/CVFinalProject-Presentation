# Object stores, keys, indexes and key ranges

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB, https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/createObjectStore, https://developer.mozilla.org/en-US/docs/Web/API/IDBObjectStore/createIndex, https://developer.mozilla.org/en-US/docs/Web/API/IDBIndex, https://developer.mozilla.org/en-US/docs/Web/API/IDBKeyRange, https://developer.mozilla.org/en-US/docs/Web/API/IDBObjectStore/getAll, https://developer.mozilla.org/en-US/docs/Web/API/IDBObjectStore/put
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/web/api/idbdatabase/createobjectstore/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/idbobjectstore/createindex/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/idbindex/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/idbkeyrange/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/idbobjectstore/getall/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/idbobjectstore/put/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Keys
| keyPath | autoIncrement | Meaning |
|---|---|---|
| No | No | Any values; you pass a separate key argument (good for `settings`: `put(value, 'pipeline')`). |
| Yes | No | Only JS objects; the key is read from the property (good for `scans` with `id: crypto.randomUUID()`). |
| No | Yes | Any values; a key is generated. |
| Yes | Yes | Generated key is written into the object at the keyPath. |
(Table summarised from "Using IndexedDB", key-generator section.) "Setting up an `autoIncrement` flag when creating the object store would enable the key generator for that object store. By default this flag is not set."

## Indexes
- `store.createIndex(indexName, keyPath, { unique, multiEntry })`, only inside `onupgradeneeded`.
- `unique: true` makes `put()`/`add()` fail (`ConstraintError`) on a duplicate index key, which aborts the transaction unless handled.
- `multiEntry: true` with an array keyPath value adds one index entry per array element (e.g. `tags`).

## Key ranges (IDBKeyRange, verbatim table)
| Range | Code |
|---|---|
| All keys ≥ x | `IDBKeyRange.lowerBound(x)` |
| All keys > x | `IDBKeyRange.lowerBound(x, true)` |
| All keys ≤ y | `IDBKeyRange.upperBound(y)` |
| All keys < y | `IDBKeyRange.upperBound(y, true)` |
| All keys ≥ x && ≤ y | `IDBKeyRange.bound(x, y)` |
| The key = z | `IDBKeyRange.only(z)` |

## Reading the library newest-first (*Note (ours)*)
```js
const idx = db.transaction('scans').objectStore('scans').index('createdAt');
const cursorReq = idx.openCursor(null, 'prev');            // newest first
// or a page of 50: idx.getAll(IDBKeyRange.upperBound(beforeTs, true), 50) then reverse()
```
`put()` inserts or replaces; `add()` fails with `ConstraintError` if the key exists.

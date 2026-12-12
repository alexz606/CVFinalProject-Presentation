# Storage API (v1, matches the shipped code)

`public/js/storage.js` (ES module, page only). Owner: indexeddb-expert. Consumers: frontend-engineer, qa-test-engineer.

## Database
- Name `old-photo-restorer` (`DB_NAME`), version `1` (`DB_VERSION`, one constant). Upgrades run in `onupgradeneeded` as a fall-through `switch (e.oldVersion)` with no `break`s.
- v1 ships exactly two stores. (`settings` and `history` stores from the schema skill are NOT created in v1; adding them is a v2 migration.)
  - `scans` (keyPath `id`, index `createdAt`): `{ id: string (crypto.randomUUID), name: string, createdAt: number (ms), params: object, width, height, damaged: boolean, enlargeMethod: string, thumb: Blob }`. Only `id` (the keyPath) is required by IndexedDB. `damaged`, `enlargeMethod` and `thumb` (and the other fields) are written by the app, not enforced by storage: `saveScan` stores the object as given and does not validate its shape.
  - `images` (keyPath `id`, index `scanId`): `{ id: '<scanId>:original' | '<scanId>:restored', scanId, blob: Blob }`. Blobs only, never base64.

## Migration rules for future versions
1. Bump `DB_VERSION` only together with a new `case N:` in the switch (case `N` upgrades from version `N` to `N+1`). Never edit an old case.
2. Cases fall through, so a user on any old version climbs to the latest in one upgrade.
3. Schema and data changes happen only inside `onupgradeneeded`, via `req.transaction.objectStore(...)`. No non-IDB `await` there.
4. Add a fixture test per old version (create DB at version N, open with new code, assert data survives).
5. Update this file in the same change. An older cached app opening a newer DB gets `VersionError` (see [Errors](#errors)).

## Errors
Every function returns a Promise and never throws synchronously. Errors are `DOMException`s; map on `e.name`:

| `name` | Meaning | Suggested UI |
|---|---|---|
| `InvalidStateError` | `db` is null/undefined or the connection is closed (versionchange, unexpected close, after `resetAppData`) | "Reload" |
| `QuotaExceededError` | disk/quota full during `saveScan` | "Storage full: delete or export scans" |
| `AbortError` | transaction aborted, or `resetAppData` cancelled via `signal` | retry / "Reset cancelled" |
| `VersionError` | `openDB` and the stored DB is newer than this code | "Reload to update the app" |
| `DataError` etc. | bad arguments (e.g. scan without `id`) | programming error |

If a `saveScan`/`deleteScan` write throws synchronously (e.g. a `DataCloneError` from `put`), the transaction is aborted and the promise rejects with the original error, with nothing written. The promise is rejected before `abort()` is called, so the `AbortError` that `onabort` reports afterwards is ignored. (BUG-2 fix; see `txDone` in `public/js/storage.js`.)

## Functions
| Function | Returns | Notes |
|---|---|---|
| `openDB({ name?, version?, onBlocked, onVersionChange, onClose })` | `Promise<IDBDatabase>` | `db.onversionchange`: marks closed, `db.close()`, calls `onVersionChange`. `db.onclose` (unexpected close): marks closed, calls `onClose`. `onBlocked` fires while another tab blocks an upgrade. Rejects with `VersionError` if the stored DB is newer. Call again to reconnect. |
| `isOpen(db)` | `boolean` (sync) | `false` for null, or a connection closed by versionchange/close event/`resetAppData`/a failed call. Use it to decide to show "Reload" or reconnect. |
| `saveScan(db, scan, { original, restored })` | `Promise<void>` | ONE `readwrite` transaction over `['scans','images']`, `durability: 'strict'`, resolves on `complete`, rejects with `event.target.error` (e.g. `QuotaExceededError`) or `AbortError` on abort. |
| `listScans(db)` | `Promise<Scan[]>` | newest first, metadata + thumb only |
| `getImage(db, scanId, kind)` | `Promise<Blob\|undefined>` | `kind` = `'original'\|'restored'` |
| `deleteScan(db, id)` | `Promise<void>` | one transaction, removes the scan and both images |
| `resetAppData({ db, name?, onBlocked, signal })` | `Promise<void>` | see [resetAppData: closed handle and cancelling](#resetappdata-closed-handle-and-cancelling) |
| `estimate()` | `Promise<{usage, quota}\|null>` | `navigator.storage.estimate()`; never rejects |
| `persist()` | `Promise<boolean>` | `navigator.storage.persist()`; page only; never rejects. Call after the first saved scan. |

All non-IDB work (PNG encoding, thumbnails) is done BEFORE `saveScan` opens its transaction.

## resetAppData: closed handle and cancelling
- It closes `db` first and marks it closed for good. If the reset then fails or is cancelled, `isOpen(db)` stays `false` and every other function rejects with `InvalidStateError`; the caller must `openDB()` again or reload.
- `onBlocked` fires while another tab still holds a connection (show "Close the other tabs...").
- `signal` (`AbortSignal`): `controller.abort()` makes the promise reject with `AbortError` right away (also if already aborted, before anything is closed). Wire it to a "Cancel" button on the blocked banner, then reconnect with `openDB()`.
- Limit: browsers cannot cancel a queued `deleteDatabase`. After an abort the delete stays queued and may still complete later, when the blocking tab closes; that tab's next `openDB` then recreates an empty library. Tell the user "reset cancelled" only together with "close the other tab or reload".

## Changelog
- 2026-12-12: Errors: documented that a synchronous write failure (e.g. `DataCloneError`) aborts the transaction and rejects with the original error (BUG-2). `scans` shape: `damaged`, `enlargeMethod`, `thumb` are written by the app, not enforced by storage. No schema change; still v1.

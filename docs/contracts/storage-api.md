# Storage API (frozen for v1)

`public/js/storage.js` (ES module, page only). Owner: indexeddb-expert. Consumers: frontend-engineer, qa-test-engineer.

## Database
- Name `old-photo-restorer`, version `1`. Upgrades use a fall-through `switch (oldVersion)`.
- Store `scans` (keyPath `id`, index `createdAt`): `{ id: string, name: string, createdAt: number (ms), params: object, width, height, damaged: boolean, enlargeMethod: string, thumb: Blob }`.
- Store `images` (keyPath `id`, index `scanId`): `{ id: '<scanId>:original' | '<scanId>:restored', scanId, blob: Blob }`.

## Functions
| Function | Returns | Notes |
|---|---|---|
| `openDB({ onBlocked, onVersionChange })` | `Promise<IDBDatabase>` | sets `db.onversionchange = () => { db.close(); onVersionChange() }`; `onBlocked` fires while another tab blocks an upgrade; rejects with `VersionError` if the stored DB is newer |
| `saveScan(db, scan, { original, restored })` | `Promise<void>` | ONE `readwrite` transaction over `['scans','images']`, `durability: 'strict'`, resolves on `complete`, rejects with `event.target.error` (e.g. `QuotaExceededError`) |
| `listScans(db)` | `Promise<Scan[]>` | newest first, metadata + thumb only |
| `getImage(db, scanId, kind)` | `Promise<Blob\|undefined>` | `kind` = `'original'\|'restored'` |
| `deleteScan(db, id)` | `Promise<void>` | one transaction, removes the scan and both images |
| `resetAppData({ db, onBlocked })` | `Promise<void>` | closes `db`, `indexedDB.deleteDatabase(name)`; calls `onBlocked` (show "Close other tabs…") while blocked; resolves on success |
| `estimate()` | `Promise<{usage, quota}\|null>` | `navigator.storage.estimate()` |

All non-IDB work (PNG encoding, thumbnails) is done BEFORE `saveScan` opens its transaction.

# 03 — IndexedDB: storing scans (image Blobs), settings and history so they survive a refresh

> Sources (official, MDN repo `mdn/content`): *IndexedDB API*, *Using IndexedDB*,
> `IDBOpenDBRequest: blocked event`, `IDBDatabase: versionchange event`, `IDBDatabase.transaction()`
> (durability option), `IDBTransaction`, `IDBObjectStore.put()`, *Storage quotas and eviction criteria*,
> `StorageManager.estimate()` / `persist()`, `Blob`.
> Published at https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API

---

## 1. Why IndexedDB (and not localStorage)

- Web Storage (`localStorage`) is **string-only** and limited to **5 MiB per origin** (MDN quotas page).
  A single restored photo can be bigger than that.
- IndexedDB stores structured-clonable values, **including `Blob` and `File`**, works asynchronously,
  supports indexes and cursors, and shares the origin's large quota (section 5).
- It is **same-origin**: the data belongs to `https://<our-site>.netlify.app`. A different Netlify
  deploy-preview URL is a **different origin** with an **empty library**. Developers on `localhost`
  see a different library from the one on the live site.
- It is also available **inside Web Workers**, so the CV worker can save its own results if we want.

## 2. Core concepts (MDN terminology)

| Concept | Meaning |
|---|---|
| Database | Opened with `indexedDB.open(name, version)`; has an integer **version**. |
| Object store | Like a table. Created **only** inside `onupgradeneeded`. Has a `keyPath` and/or `autoIncrement` key generator. |
| Index | Lets you look records up by another property (`createIndex(name, keyPath, {unique})`). |
| Transaction | Every read/write happens in one. Modes: `readonly`, `readwrite`, `versionchange` (schema changes only, created by `open`). |
| Request | Each operation returns an `IDBRequest` with `onsuccess` / `onerror`. |
| Cursor | Iterates records (`openCursor(range, direction)`); `prev` gives newest-first. |

## 3. Versions and upgrades

- MDN: *"The second parameter to the open method is the version of the database. The version of the
  database determines the database schema."*
- Versions are integers (`2.4` is rounded down to `2`). Opening with a **lower** version than the one on
  disk fails with `VersionError` (`VER_ERR`). This happens when an old cached build of the app
  meets a database a newer build has upgraded.
- `onupgradeneeded` *"is the only place where you can alter the structure of the database"*. It
  receives `event.oldVersion` and `event.newVersion`. Use a **fall-through migration** so a user on any
  old version lands on the latest:

```js
const DB_NAME = 'old-photo-restorer';
const DB_VERSION = 2;

export function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const db = req.result;
      const tx = req.transaction;                    // the versionchange transaction
      switch (e.oldVersion) {                        // deliberately no `break`s
        case 0: {
          const scans = db.createObjectStore('scans', { keyPath: 'id' });   // id = crypto.randomUUID()
          scans.createIndex('createdAt', 'createdAt');
          scans.createIndex('name', 'name');
          db.createObjectStore('images', { keyPath: 'id' });                // big Blobs, same id as scan
          db.createObjectStore('settings', { keyPath: 'key' });
        }
        // falls through
        case 1: {
          const history = db.createObjectStore('history', { autoIncrement: true });
          history.createIndex('scanId', 'scanId');
          history.createIndex('at', 'at');
          // migrating existing data in place is allowed here via `tx.objectStore(...)`
        }
      }
    };

    req.onblocked = () => {
      // Another tab still holds the old version open (see section 4 and doc 05).
      showBanner('Please close other tabs of Old Photo Restorer to finish updating.');
    };

    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {                   // a NEWER tab wants to upgrade
        db.close();
        showBanner('A new version is available. Reload this tab.');
      };
      db.onclose = () => { /* unexpected close (e.g. data cleared in DevTools) -> reopen lazily */ };
      resolve(db);
    };
    req.onerror = () => reject(req.error);           // includes VersionError
  });
}
```

## 4. The "blocked upgrade" problem (multiple tabs)

MDN, *Version changes while a web app is open in another tab*: *"When you call `open()` with a greater
version than the actual version of the database, all other open databases must explicitly acknowledge
the request before you can start making changes to the database (an `onblocked` event is fired until
they are closed or reloaded)."* And in the other tab: *"Make sure to add a handler to be notified if
another page requests a version change. We must close the database... If you don't do this then the
upgrade won't happen until the user closes the tab."*

The `blocked` event: *"executed when an open connection to a database is blocking a `versionchange`
transaction on the same database."*

**Rule for the agents:** every connection, including one opened in the worker, must have
`db.onversionchange = () => db.close()`. Every `open()` must handle `onblocked` with a visible message.
Without both, a deploy that bumps `DB_VERSION` leaves new tabs hanging forever on a library that never
loads (doc 05).

## 5. Transactions

- `db.transaction(storeNames, mode, options)`. Use `readonly` unless you write. MDN: *"You can
  concurrently run multiple `readonly` transactions with overlapping scopes, but you can have only one
  `readwrite` transaction for an object store"* at a time.
- **Auto-commit / lifetime:** *"Transactions are tied very closely to the event loop. If you make a
  transaction and return to the event loop without using it then the transaction will become
  inactive."* So **never `await` unrelated work** (a `fetch`, `convertToBlob`, `createImageBitmap`, or
  a worker round-trip) in the middle of a transaction. Produce all Blobs **first**, then open the
  transaction and issue all `put`s synchronously. Otherwise you get `TransactionInactiveError`.
- Events: `complete` (committed), `error` (bubbles from requests; *"the default behavior of an error
  is to abort the transaction"*), `abort`. Resolve your promise on **`complete`**, not on the request's
  `success`.
- **Atomicity:** write the scan metadata, its image Blobs, and its first history entry in **one**
  `readwrite` transaction over `['scans','images','history']`, so a crash can't leave half a scan.
  MDN warns about splitting "clear" and "write" into separate transactions for the same reason.
- **Durability:** `db.transaction(stores, 'readwrite', { durability: 'strict' | 'relaxed' | 'default' })`.
  MDN: `strict` *"is recommended where the risk of data loss outweighs the impact of its use on
  performance and power"*; `relaxed` is for *"ephemeral data such as caches"*. Use `strict` for
  saving a scan (user data that can't be recomputed if the original is lost) and `relaxed` for UI
  settings.
- Do not rely on `unload`/`beforeunload` to save: MDN says that transactions created there may never complete.

```js
async function saveScan({ meta, original, restored, thumb, params }) {
  const db = await dbPromise;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['scans', 'images', 'history'], 'readwrite', { durability: 'strict' });
    tx.objectStore('images').put({ id: meta.id, original, restored, thumb });   // Blobs stored directly
    tx.objectStore('scans').put({ ...meta, sizeBytes: original.size + restored.size + thumb.size });
    tx.objectStore('history').add({ scanId: meta.id, action: 'restore', params, at: Date.now() });
    tx.oncomplete = () => resolve(meta.id);
    tx.onerror = () => reject(tx.error);            // e.g. QuotaExceededError
    tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
  });
}
```

## 6. Recommended schema (v2)

| Store | Key | Indexes | Value | Why |
|---|---|---|---|---|
| `scans` | `id` (UUID) | `createdAt`, `name` | `{ id, name, createdAt, updatedAt, width, height, outWidth, outHeight, source: 'upload'|'webcam', params, sizeBytes, mime }` | Small records: the library grid lists these quickly with a `createdAt` cursor in `prev` direction (newest first). |
| `images` | `id` (same UUID) | none | `{ id, original: Blob, restored: Blob, thumb: Blob }` | Large binary data kept out of list queries. Only loaded when a scan is opened. |
| `settings` | `key` | none | `{ key: 'defaults', value: { denoise, scratchKernel, sharpenAmount, upscale } }`, `{ key:'theme', ... }` | User preferences. |
| `history` | auto-increment | `scanId`, `at` | `{ scanId, action: 'restore'|'rename'|'delete'|'reprocess', params, at, durationMs, heapBytes? }` | Audit trail / undo / "what did I do to this photo". |

Notes:
- **Store `Blob`s, not data-URLs or base64.** Blobs are structured-clonable, and storing them avoids
  base64's +33 % size. Display them with `URL.createObjectURL(blob)` and `URL.revokeObjectURL` later.
- Thumbnails (~256 px JPEG/WebP via `OffscreenCanvas.convertToBlob({type:'image/webp', quality:0.8})`)
  keep the library grid fast and light on memory.
- Deleting a scan = one `readwrite` transaction deleting `scans[id]`, `images[id]`, and the
  `history` entries found through the `scanId` index (or keep them and log a `delete` action).
- A thin wrapper is fine (MDN lists `idb`, `idb-keyval`, Dexie.js), but raw IndexedDB as above keeps the
  project dependency-free and easy to explain.

## 7. Storage limits, eviction and persistence

From MDN *Storage quotas and eviction criteria*:

- Data is **best-effort** by default: it *"persists as long as the origin is below its quota, the device
  has enough storage space, and the user doesn't choose to delete the data"*. **Persistent** data is
  evicted only by the user.
- **Chrome/Chromium:** *"an origin can store up to 60% of the total disk size in both persistent and
  best-effort modes"*.
- **Firefox:** best-effort = the smaller of 10 % of disk or the group limit (10 GiB); persistent = up to
  50 % of disk (capped at 8 TiB).
- **Safari (macOS 14 / iOS 17+):** about 60 % of disk for browser apps, about 15 % for embedded WebViews. Safari
  also **proactively evicts origins that aren't used regularly**. Older Safari started at 1 GiB and
  then prompted the user.
- **Private/Incognito** windows: different quotas, and data is usually deleted when the session ends.
- Over quota → **`QuotaExceededError`** (surfaces as `tx.error` on a write).
- Eviction under storage pressure is **LRU per origin** and wipes the **whole origin**, not single records.

APIs:

```js
const { usage, quota } = await navigator.storage.estimate();   // estimates only (MDN)
const persisted = await navigator.storage.persist();            // true if granted
// Chrome/Safari decide automatically from user engagement (no prompt); Firefox shows a prompt.
// persist() is NOT available in Web Workers (MDN), so call it from the page, e.g. after the first saved scan.
```

App behaviour to implement:
- Show "Library: 312 MB used of ~X GB" in settings, from `estimate()`.
- Call `persist()` after the user saves their first scan. Show the result ("Storage: persistent / may be
  cleared by the browser").
- Catch `QuotaExceededError` → "Storage full: delete some scans or export them", and never lose the
  in-memory result (offer a download instead).
- Provide **Export** (download PNG/ZIP) because users can lose browser storage at any time (Clear site
  data, Safari eviction, Incognito).

## 8. Practical gotchas

- `onupgradeneeded` must never `await` anything asynchronous outside IndexedDB. The versionchange
  transaction auto-commits like any other.
- Keys must be valid IndexedDB keys (string/number/Date/array); `crypto.randomUUID()` strings are ideal.
- `getAll()` on `images` loads every Blob handle. Use the `scans` store for lists.
- DevTools does **not** live-update IndexedDB views. Click Refresh (doc 05).
- Keep `DB_VERSION` in one module and bump it **only** together with a migration `case`.

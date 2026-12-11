# 05 — Why the app can hang, and how a user fixes it in Chrome DevTools

> Sources (official): Chrome DevTools docs (repo `GoogleChrome/developer.chrome.com`):
> *View and change IndexedDB data*, *Debug Progressive Web Apps* (Clear storage section),
> *Fix memory problems*, *Cache storage*; MDN *Using IndexedDB* (version changes, browser shutdown),
> `blocked` / `versionchange` events, *Using Web Workers*, `Worker.terminate()`, Storage quotas;
> OpenCV "Using OpenCV.js". Plus our own tests with opencv.js 4.12/5.0 (docs 01–02).
> Live page: https://developer.chrome.com/docs/devtools/storage/indexeddb
>
> Note on UI names: the DevTools docs source we could read calls the pane **"Clear storage"**. Current
> Chrome names it **"Storage"** (Application panel → Application section → Storage). The button is
> still **"Clear site data"**. Items marked **[verify]** are from general knowledge of current Chrome.

---

## 1. Symptom → cause → fix (quick table)

| Symptom | Likely cause | Fix (user) | Prevention (developer) |
|---|---|---|---|
| "Loading image engine…" forever, Restore button disabled | opencv.js failed to load (404, wrong path, stale cache) **or** the *thenable trap*: a bare `await cv` on a Module-style build spins forever (verified, doc 01) | Hard reload (§5). If still stuck: DevTools Console, pick the **worker** context, look for errors. | Use the `cvReady()` helper; 30 s ready-timeout with Retry; `worker.onerror` handler. |
| Page freezes during "Restore" (can't click, spinner stops) | CV work running on the **main thread** | Wait, or close the tab | All OpenCV in a Web Worker (doc 02). |
| Progress stops, page still responsive, nothing returns | **Stuck worker**: very large image, infinite loop, or a crash with no `error` message posted back | Press **Cancel** (= `worker.terminate()` + new worker); reload the page | Per-job timeout → `terminate()` + restart; size caps; progress messages. |
| Works for the first N photos, then every restore fails with a number like `7032912` | **Wasm heap exhausted**: `cv.Mat`s not deleted, heap hit its 1 GiB ceiling (verified, doc 02) | Reload the page (new worker = fresh heap) | `try/finally` delete discipline; recycle the worker; cap image sizes. |
| Tab crashes ("Aw, Snap! Out of memory") | A huge upscale (e.g. ×4 of a 12 MP photo) plus canvases plus Blobs | Reload; use a smaller scale | Cap the output size; process one job at a time; revoke object URLs. |
| Library never appears after an app update; no error | **Blocked IndexedDB upgrade**: another tab still has the old DB version open and doesn't close it on `versionchange` | Close **all other tabs** of the site, then reload. Or DevTools → Application → IndexedDB → Delete database (loses data). | `db.onversionchange = () => db.close()` on every connection; `onblocked` banner (doc 03). |
| "VersionError" in Console, library empty | An **old cached app** (lower `DB_VERSION`) opened a DB that a newer build upgraded | Hard reload / clear cache so the new JS loads | Don't cache app JS as immutable; handle `VersionError` with "Please reload". |
| Saving fails: `QuotaExceededError` | Origin storage quota full / disk nearly full | Delete scans in the app, or DevTools → Application → Storage → check usage | Show usage from `navigator.storage.estimate()`; offer export. |
| Library disappeared | Site data cleared, Incognito ended, Safari evicted it, or a **different origin** (a deploy preview URL or localhost) | Use the production URL; restore from exports | `navigator.storage.persist()`; export feature. |
| Old version of the app keeps showing after a deploy | Browser cache or **service worker** serving stale files | DevTools → Application → Service workers → Unregister; then Clear site data; hard reload | Versioned file names; no `immutable` on unversioned files. |

## 2. Why each hang happens (background for the agents)

1. **Synchronous Wasm on the main thread.** Every `cv.*` call blocks its thread until it returns. Wasm
   is fast, but inpainting or bilateral-filtering a 12 MP image can still take seconds. A worker turns
   the freeze into a background task (MDN Web Workers).
2. **Stuck worker.** A worker that never posts back looks exactly like "the app hangs". Synchronous code
   inside it can't be interrupted, except by `worker.terminate()`, which MDN describes as immediately
   terminating the worker. Hence: timeouts, a Cancel button, and auto-restart.
3. **Wasm memory.** The heap is a single growable buffer (128 MiB → max 1 GiB for opencv.js). It never
   shrinks, and leaked Mats are never collected by the JS GC. When it is full, OpenCV throws a bare number.
   Only a new worker gets a fresh heap.
4. **Blocked database upgrade.** MDN: when `open()` asks for a higher version, *"all other open databases
   must explicitly acknowledge the request… (an `onblocked` event is fired until they are closed or
   reloaded)"*. Without `onversionchange → close()`, *"the upgrade won't happen until the user closes the tab."*
   The new tab's `open()` neither succeeds nor fails, so it waits forever.
5. **Transactions that never complete.** `await`-ing non-IDB work inside a transaction makes it
   inactive (`TransactionInactiveError`). An unhandled request error aborts the whole transaction. A
   promise that only listens for `success` and not `error`/`abort` never settles, and the UI waits
   forever. MDN also notes that transactions started in `unload` handlers may never complete.

## 3. Chrome DevTools: IndexedDB (official steps)

Open DevTools (F12 / Ctrl+Shift+I / Cmd+Opt+I) → **Application** panel.

**View data**
1. Expand **IndexedDB** in the sidebar to see the databases (shown as `old-photo-restorer — https://<site>`).
2. Click the database to see its **origin and version number**. This is useful for diagnosing
   VersionError/blocked upgrades.
3. Click an object store (`scans`, `images`, `settings`, `history`) to see its key-value pairs. It shows
   **Total entries** and, for auto-increment stores like `history`, the **Key generator value**.
4. Click a cell in the **Value** column to expand it. Blobs show up as Blob entries.
5. Click an index (`createdAt`, `name`, `scanId`) to sort the store by that index.

**Refresh:** *"IndexedDB values in the Application panel do not update in real-time."* Click
**Refresh** on an object store, or **Refresh database** on the database view.

**Edit:** keys and values can't be edited in the panel. Run JavaScript from a **Snippet** or the
Console (DevTools has page context).

**Delete**
- One record: select the row → press **Delete** or click **Delete Selected**.
- All records in a store: open the store → **Clear object store**.
- The whole database: open the database → **Delete database**. This is the fix for a corrupted schema
  or a stuck upgrade. It loses the library, and the app recreates an empty DB on the next load.
- All IndexedDB data for the site: open the **Clear storage** pane (now "Storage"), make sure
  **IndexedDB** is checked, and click **Clear site data**.

Known limitation (official): third-party (iframe) databases are not visible.

## 4. Chrome DevTools: Storage pane and "Clear site data"

Application → **Storage** (older docs: "Clear storage"):
- Shows **usage** per storage type and the quota for the origin. Compare with `navigator.storage.estimate()`.
- **Simulate custom storage quota** checkbox: set a tiny quota (e.g. 20 MB) to **test the
  `QuotaExceededError` path** without filling the disk **[verify the exact label in your Chrome version]**.
- **Clear site data**: wipes IndexedDB, Cache Storage, local/session storage, cookies, and unregisters
  service workers (checkboxes choose which). The official PWA docs: this pane *"lets you unregister
  service workers and clear all caches and storage with a single button click."* It is the "factory reset"
  for this app. **Warn users that it deletes their whole library** unless they exported it.

Also useful:
- Application → **Service workers**: *Unregister*, *Update on reload*, *Bypass for network*.
- Application → **Cache storage**: inspect or delete a pre-cached opencv.js.
- Network panel: **Disable cache** (while DevTools is open), and right-click the reload button → **Empty
  cache and hard reload** **[verify]**.
- `chrome://indexeddb-internals` lists every origin's IndexedDB with *force close* / *delete* actions,
  which helps with a connection stuck open by another tab **[verify]**.

## 5. Chrome tools for stuck workers and memory

- **Console context selector** (the "top" dropdown) → choose `cv-worker.js` to see the worker's own
  logs/errors and run `cv.getBuildInformation()` or `cv.HEAPU8?.byteLength` inside it **[verify]**.
- **Sources** panel → **Threads** pane: pause the worker to see where it is stuck (for example inside an
  opencv.js Wasm frame, or a microtask loop from the thenable trap) **[verify]**.
- **Chrome Task Manager** (official, *Fix memory problems*): press **Shift+Esc** (or Chrome menu → More
  tools → Task manager), right-click the header, and enable **JavaScript memory**. A **dedicated worker
  row** whose memory climbs with each restore and never drops points to leaked Mats. Chrome can
  also end the process there.
- **Memory** panel: heap snapshots and allocation timelines for JS-side leaks (object URLs never
  revoked, Blobs held in arrays, detached `<img>` elements in the library grid). Wasm heap growth shows as one large
  ArrayBuffer.
- **Performance** panel: record a restore. Long tasks on the **Main** track mean CV work leaked onto
  the main thread.

## 6. A "Reset" recipe to give end users (copy into the app's Help page)

1. Close every other tab of the Old Photo Restorer.
2. Reload the page (Ctrl+Shift+R / Cmd+Shift+R).
3. Still stuck? Press **F12** → **Application** → **IndexedDB** → `old-photo-restorer` → check the
   **version**, then **Refresh database**.
4. Library broken? **Export** what you can first, then **Delete database** and reload.
5. Last resort: **Application → Storage → Clear site data** (deletes everything for this site,
   including your saved scans and the offline copy of the app), then reload.

## 7. In-app safeguards (so users rarely need DevTools)

- Status line: "Image engine: loading / ready / failed (Retry)".
- Cancel button + automatic timeout → `worker.terminate()` + respawn.
- A "Close other tabs to finish updating" banner from `onblocked`; "Reload to update" from `onversionchange`.
- Settings → Storage: usage/quota, persistence status, **Export all**, **Delete all scans** (uses
  `indexedDB.deleteDatabase`, which itself can be `blocked`; handle that too).
- Error messages translate OpenCV numeric exceptions with `cv.exceptionFromPtr(e).msg`.

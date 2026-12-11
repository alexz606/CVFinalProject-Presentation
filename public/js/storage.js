// Scan library in IndexedDB (owner: indexeddb-expert). Contract: docs/contracts/storage-api.md.
export const DB_NAME = 'old-photo-restorer';
export const DB_VERSION = 1;

// Connections we know are closed (versionchange, unexpected close, reset). A closed handle is never
// used again: every function rejects with InvalidStateError so the UI can show "Reload".
const closedDbs = new WeakSet();

const invalidState = (msg) => new DOMException(msg, 'InvalidStateError');
const abortError = (msg) => new DOMException(msg, 'AbortError');

/** true while `db` is an open connection this module has not seen closing. */
export function isOpen(db) {
  return !!db && typeof db.transaction === 'function' && !closedDbs.has(db);
}

/** Open (and if needed upgrade) the database. Never blocks another tab: onversionchange closes us.
 *  Rejects with VersionError (stored DB is newer), or the browser's error. */
export function openDB({ name = DB_NAME, version = DB_VERSION, onBlocked, onVersionChange, onClose } = {}) {
  return new Promise((resolve, reject) => {
    let req;
    try { req = indexedDB.open(name, version); } catch (e) { reject(e); return; }
    req.onupgradeneeded = (e) => {
      const db = req.result;
      switch (e.oldVersion) {   // fall through on purpose: run every step from oldVersion up
        case 0: {
          db.createObjectStore('scans', { keyPath: 'id' }).createIndex('createdAt', 'createdAt');
          db.createObjectStore('images', { keyPath: 'id' }).createIndex('scanId', 'scanId');
        }
        // future: case 1: ...
      }
    };
    req.onblocked = (e) => onBlocked?.(e);
    req.onerror = () => reject(req.error);                 // VersionError lands here
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = (e) => { closedDbs.add(db); db.close(); onVersionChange?.(e); };
      db.onclose = (e) => { closedDbs.add(db); onClose?.(e); };   // unexpected close (site data cleared, disk error)
      resolve(db);
    };
  });
}

/** Resolve on `complete`; reject on error/abort. `fn` places the requests: if it throws synchronously (e.g.
 *  DataCloneError from put()), the transaction is aborted (guarded: it may already be finished) so nothing
 *  commits, and the promise rejects with the ORIGINAL error. It is rejected before abort() is called, so the
 *  AbortError that onabort reports afterwards is a no-op (a promise settles only once). */
const txDone = (tx, fn) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = (e) => reject(e.target.error ?? tx.error);   // bubbled request error: tx.error is still null here
  tx.onabort = () => reject(tx.error ?? abortError('Transaction aborted'));
  try { fn?.(); }
  catch (err) {
    reject(err);
    try { tx.abort(); } catch { /* transaction already finished */ }
  }
});
const req2p = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });

/** Run `fn(db)` so that every failure (closed db, bad args, sync throw) is a rejected Promise. */
async function guarded(db, fn) {
  if (!isOpen(db)) throw invalidState('The library connection is closed. Reload the page.');
  try { return await fn(db); }
  catch (e) {
    if (e?.name === 'InvalidStateError') closedDbs.add(db);   // the browser says it is closed: remember
    throw e;
  }
}

/** Save a scan and both images atomically. All Blobs must already exist (no awaits inside). */
export function saveScan(db, scan, { original, restored } = {}) {
  return guarded(db, () => {
    const tx = db.transaction(['scans', 'images'], 'readwrite', { durability: 'strict' });
    return txDone(tx, () => {
      tx.objectStore('scans').put(scan);
      const images = tx.objectStore('images');
      images.put({ id: `${scan.id}:original`, scanId: scan.id, blob: original });
      images.put({ id: `${scan.id}:restored`, scanId: scan.id, blob: restored });
    });
  });
}

export function listScans(db) {
  return guarded(db, async () => {
    const all = await req2p(db.transaction('scans').objectStore('scans').index('createdAt').getAll());
    return all.reverse();
  });
}

export function getImage(db, scanId, kind) {
  return guarded(db, async () => {
    const rec = await req2p(db.transaction('images').objectStore('images').get(`${scanId}:${kind}`));
    return rec?.blob;
  });
}

export function deleteScan(db, id) {
  return guarded(db, () => {
    const tx = db.transaction(['scans', 'images'], 'readwrite');
    return txDone(tx, () => {
      tx.objectStore('scans').delete(id);
      tx.objectStore('images').delete(`${id}:original`);
      tx.objectStore('images').delete(`${id}:restored`);
    });
  });
}

/** Delete the whole database (the "Reset app data" button). Closes our own connection first, and marks it
 *  closed for good: if the reset then fails or is cancelled, isOpen(db) is false and every function rejects
 *  with InvalidStateError until the caller reopens with openDB() (or reloads).
 *  Pass `signal` (AbortSignal) to stop waiting on a blocked delete: rejects with AbortError.
 *  A browser cannot cancel a queued deleteDatabase(); after abort it may still finish later, when the
 *  other tab closes. */
export function resetAppData({ db, name = DB_NAME, onBlocked, signal } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(abortError('Reset cancelled')); return; }
    if (db) { closedDbs.add(db); try { db.close(); } catch { /* already closed */ } }
    let req;
    try { req = indexedDB.deleteDatabase(name); } catch (e) { reject(e); return; }
    let settled = false;
    const finish = (fn, v) => { if (settled) return; settled = true; signal?.removeEventListener('abort', onAbort); fn(v); };
    const onAbort = () => finish(reject, abortError('Reset cancelled'));
    signal?.addEventListener('abort', onAbort, { once: true });
    req.onblocked = (e) => { if (!settled) onBlocked?.(e); };
    req.onsuccess = () => finish(resolve);
    req.onerror = () => finish(reject, req.error);
  });
}

export async function estimate() {
  try { return await navigator.storage?.estimate?.() ?? null; } catch { return null; }
}

/** Ask the browser not to evict the library. Page only. Resolves true/false, never rejects. */
export async function persist() {
  try { return await navigator.storage?.persist?.() ?? false; } catch { return false; }
}

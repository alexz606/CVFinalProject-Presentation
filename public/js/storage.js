// Scan library in IndexedDB (owner: indexeddb-expert). Contract: docs/contracts/storage-api.md.
export const DB_NAME = 'old-photo-restorer';
export const DB_VERSION = 1;

/** Open (and if needed upgrade) the database. Never blocks another tab: onversionchange closes us. */
export function openDB({ name = DB_NAME, version = DB_VERSION, onBlocked, onVersionChange } = {}) {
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
      db.onversionchange = (e) => { db.close(); onVersionChange?.(e); };
      resolve(db);
    };
  });
}

const txDone = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = (e) => reject(e.target.error ?? tx.error);   // bubbled request error: tx.error is still null here
  tx.onabort = () => reject(tx.error ?? new DOMException('Transaction aborted', 'AbortError'));
});
const req2p = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });

/** Save a scan and both images atomically. All Blobs must already exist (no awaits inside). */
export function saveScan(db, scan, { original, restored }) {
  const tx = db.transaction(['scans', 'images'], 'readwrite', { durability: 'strict' });
  const done = txDone(tx);
  tx.objectStore('scans').put(scan);
  const images = tx.objectStore('images');
  images.put({ id: `${scan.id}:original`, scanId: scan.id, blob: original });
  images.put({ id: `${scan.id}:restored`, scanId: scan.id, blob: restored });
  return done;
}

export async function listScans(db) {
  const all = await req2p(db.transaction('scans').objectStore('scans').index('createdAt').getAll());
  return all.reverse();
}

export async function getImage(db, scanId, kind) {
  const rec = await req2p(db.transaction('images').objectStore('images').get(`${scanId}:${kind}`));
  return rec?.blob;
}

export function deleteScan(db, id) {
  const tx = db.transaction(['scans', 'images'], 'readwrite');
  const done = txDone(tx);
  tx.objectStore('scans').delete(id);
  tx.objectStore('images').delete(`${id}:original`);
  tx.objectStore('images').delete(`${id}:restored`);
  return done;
}

/** Delete the whole database (the "Reset app data" button). Close our own connection first. */
export function resetAppData({ db, name = DB_NAME, onBlocked } = {}) {
  db?.close();
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name);
    req.onblocked = (e) => onBlocked?.(e);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function estimate() {
  try { return await navigator.storage?.estimate?.() ?? null; } catch { return null; }
}

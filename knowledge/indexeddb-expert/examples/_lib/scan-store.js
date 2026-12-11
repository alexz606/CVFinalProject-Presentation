// The app's storage module in miniature (ES module, runs in a page or a worker).
// Schema v2: scans {id, title, createdAt, favorite, params, thumb:Blob}  (index createdAt, favorite)
//            images {id: `${scanId}:orig|restored`, scanId, blob:Blob}    (index scanId)
//            settings (out-of-line keys)
export const DB_NAME = 'photo-restorer';
export const DB_VERSION = 2;

export function openDB({ name = DB_NAME, version = DB_VERSION, onBlocked, onVersionChange } = {}) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, version);
    req.onupgradeneeded = (e) => {
      const db = req.result, tx = req.transaction;
      switch (e.oldVersion) {          // fall through on purpose: run every step from oldVersion up
        case 0: {
          const scans = db.createObjectStore('scans', { keyPath: 'id' });
          scans.createIndex('createdAt', 'createdAt');
          db.createObjectStore('images', { keyPath: 'id' }).createIndex('scanId', 'scanId');
        } // falls through
        case 1: {
          tx.objectStore('scans').createIndex('favorite', 'favorite');
          db.createObjectStore('settings');
          // data migration inside the same versionchange transaction:
          tx.objectStore('scans').openCursor().onsuccess = (ev) => {
            const c = ev.target.result; if (!c) return;
            if (c.value.favorite === undefined) c.update({ ...c.value, favorite: 0 });
            c.continue();
          };
        }
      }
    };
    req.onblocked = (e) => onBlocked?.(e);
    req.onerror = () => reject(req.error);            // VersionError lands here
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = (e) => { db.close(); onVersionChange?.(e); };  // never block another tab
      resolve(db);
    };
  });
}

const done = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  // A request error bubbles to tx.onerror BEFORE the abort: tx.error is still null there,
  // so take the request's error from event.target (verified in Chromium).
  tx.onerror = (e) => reject(e.target.error ?? tx.error);
  tx.onabort = () => reject(tx.error ?? new DOMException('Transaction aborted', 'AbortError'));
});

// One readwrite transaction over both stores: a scan never exists without its images.
// All non-IDB work (encoding, thumbnails) must be finished BEFORE calling this.
export function saveScan(db, scan, { orig, restored }) {
  const tx = db.transaction(['scans', 'images'], 'readwrite', { durability: 'strict' });
  tx.objectStore('scans').put(scan);
  const images = tx.objectStore('images');
  images.add({ id: `${scan.id}:orig`, scanId: scan.id, blob: orig });
  images.add({ id: `${scan.id}:restored`, scanId: scan.id, blob: restored });
  return done(tx);
}

const req2p = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export async function listScans(db) {               // newest first, metadata only
  const all = await req2p(db.transaction('scans').objectStore('scans').index('createdAt').getAll());
  return all.reverse();
}
export const getImage = (db, scanId, kind) =>
  req2p(db.transaction('images').objectStore('images').get(`${scanId}:${kind}`));
export const countImages = (db) => req2p(db.transaction('images').objectStore('images').count());

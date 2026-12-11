import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withStorePages } from '../_lib/harness.mjs';

test('v1 data survives the v2 upgrade; image Blobs survive a page reload byte-for-byte', async () => {
  await withStorePages(async ({ open }) => {
    const { page, errors } = await open();

    // 1. Simulate the OLD app (schema v1) with one saved scan.
    await page.evaluate(() => new Promise((resolve, reject) => {
      const r = indexedDB.open('photo-restorer', 1);
      r.onupgradeneeded = () => {
        const s = r.result.createObjectStore('scans', { keyPath: 'id' });
        s.createIndex('createdAt', 'createdAt');
        r.result.createObjectStore('images', { keyPath: 'id' }).createIndex('scanId', 'scanId');
      };
      r.onsuccess = () => {
        const tx = r.result.transaction('scans', 'readwrite');
        tx.objectStore('scans').put({ id: 'old-1', title: 'Grandma 1952', createdAt: 1 });
        tx.oncomplete = () => { r.result.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
    }));

    // 2. NEW app opens v2 → migration runs, then save a scan with real PNG Blobs.
    const saved = await page.evaluate(async () => {
      const db = await store.openDB();
      const c = new OffscreenCanvas(64, 48); const g = c.getContext('2d');
      g.fillStyle = '#a0522d'; g.fillRect(0, 0, 64, 48); g.fillStyle = '#fff'; g.fillRect(8, 8, 20, 10);
      const orig = await c.convertToBlob({ type: 'image/png' });       // non-IDB work FIRST
      g.filter = 'blur(1px)'; g.drawImage(c, 0, 0);
      const restored = await c.convertToBlob({ type: 'image/png' });
      await store.saveScan(db, { id: 'new-1', title: 'Wedding', createdAt: 2, favorite: 1, thumb: orig }, { orig, restored });
      const meta = { version: db.version, stores: [...db.objectStoreNames],
        indexes: [...db.transaction('scans').objectStore('scans').indexNames] };
      db.close();
      return { ...meta, bytes: Array.from(new Uint8Array(await restored.arrayBuffer())) };
    });
    assert.equal(saved.version, 2);
    assert.deepEqual(saved.stores, ['images', 'scans', 'settings']);
    assert.deepEqual(saved.indexes, ['createdAt', 'favorite']);

    // 3. Reload the page: everything must still be there.
    await page.reload();
    await page.waitForFunction(() => window.storeReady === true);
    const after = await page.evaluate(async () => {
      const db = await store.openDB();
      const scans = await store.listScans(db);
      const img = await store.getImage(db, 'new-1', 'restored');
      const out = { scans: scans.map((s) => [s.id, s.favorite]), isBlob: img.blob instanceof Blob,
        type: img.blob.type, bytes: Array.from(new Uint8Array(await img.blob.arrayBuffer())),
        thumbIsBlob: scans[0].thumb instanceof Blob };
      db.close(); return out;
    });
    assert.deepEqual(after.scans, [['new-1', 1], ['old-1', 0]], 'newest first; old record got favorite=0 by migration');
    assert.equal(after.isBlob, true);
    assert.equal(after.thumbIsBlob, true);
    assert.equal(after.type, 'image/png');
    assert.deepEqual(after.bytes, saved.bytes, 'identical bytes after reload');
    assert.deepEqual(errors, []);
  });
});

test('opening with an older version → VersionError (rejects, does not hang)', async () => {
  await withStorePages(async ({ open }) => {
    const { page } = await open();
    const name = await page.evaluate(async () => {
      (await store.openDB()).close();                         // db is now v2
      try { await store.openDB({ version: 1 }); return 'opened?!'; } catch (e) { return e.name; }
    });
    assert.equal(name, 'VersionError');
  });
});

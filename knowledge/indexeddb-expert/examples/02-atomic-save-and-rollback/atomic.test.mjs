import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withStorePages } from '../_lib/harness.mjs';

test('a failing request rolls back the WHOLE save (no scan without its images)', async () => {
  await withStorePages(async ({ open }) => {
    const { page } = await open();
    const r = await page.evaluate(async () => {
      const db = await store.openDB();
      const b = new Blob(['x'], { type: 'image/png' });
      await store.saveScan(db, { id: 's1', createdAt: 1, favorite: 0 }, { orig: b, restored: b });
      // Second save reuses image key 's1:orig' via add() → ConstraintError → whole tx aborts.
      let err = null;
      try { await store.saveScan(db, { id: 's1', title: 'CHANGED', createdAt: 1, favorite: 0 }, { orig: b, restored: b }); }
      catch (e) { err = e.name; }
      const scans = await store.listScans(db);
      const out = { err, title: scans[0].title ?? null, count: scans.length, images: await store.countImages(db) };
      db.close(); return out;
    });
    assert.equal(r.err, 'ConstraintError');
    assert.equal(r.title, null, 'the scans.put in the failed tx was rolled back');
    assert.equal(r.count, 1);
    assert.equal(r.images, 2);
  });
});

test('transaction lifetime: microtask ok; macrotask → TransactionInactiveError; after complete → InvalidStateError', async () => {
  await withStorePages(async ({ open }) => {
    const { page } = await open();
    const r = await page.evaluate(async () => {
      const db = await store.openDB();
      const tryPut = (tx, v) => { try { tx.objectStore('settings').put(v, 'pipeline'); return 'ok'; } catch (e) { return e.name; } };
      const out = {};
      let tx = db.transaction('settings', 'readwrite');
      tx.objectStore('settings').put({ strength: 1 }, 'pipeline');
      await Promise.resolve();                                   // microtask: still the same task
      out.afterMicrotask = tryPut(tx, { strength: 2 });
      await new Promise((res) => (tx.oncomplete = res));

      tx = db.transaction('settings', 'readwrite');
      const big = new Blob([new Uint8Array(20e6)]);
      for (let i = 0; i < 10; i++) tx.objectStore('settings').put(big, 'big' + i); // keep requests pending
      await new Promise((res) => setTimeout(res, 0));            // e.g. await canvas.convertToBlob()
      out.afterMacrotask = tryPut(tx, { strength: 3 });
      await new Promise((res) => (tx.oncomplete = res));
      out.afterComplete = tryPut(tx, { strength: 4 });

      out.value = await new Promise((res) => {
        const g = db.transaction('settings').objectStore('settings').get('pipeline');
        g.onsuccess = () => res(g.result);
      });
      db.close(); return out;
    });
    assert.equal(r.afterMicrotask, 'ok');
    assert.equal(r.afterMacrotask, 'TransactionInactiveError');
    assert.equal(r.afterComplete, 'InvalidStateError');
    assert.deepEqual(r.value, { strength: 2 }, 'only the puts made while active were stored');
  });
});

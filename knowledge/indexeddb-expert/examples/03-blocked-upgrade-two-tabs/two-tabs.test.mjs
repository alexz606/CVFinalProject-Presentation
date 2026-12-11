import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withStorePages } from '../_lib/harness.mjs';

// Tab A runs the OLD app (v1). Tab B loads the NEW app (v2) and must upgrade.
const openV1 = (withHandler) => new Promise((resolve) => {
  const r = indexedDB.open('photo-restorer', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('scans', { keyPath: 'id' }).createIndex('createdAt', 'createdAt');
  r.onsuccess = () => {
    window.dbA = r.result; window.gotVersionChange = false;
    if (withHandler) r.result.onversionchange = () => { r.result.close(); window.gotVersionChange = true; };
    resolve();
  };
});

test('BAD: old tab ignores versionchange → new tab is blocked and open() never finishes', async () => {
  await withStorePages(async ({ open }) => {
    const a = await open(); const b = await open();
    await a.page.evaluate(openV1, false);
    const r = await b.page.evaluate(() => new Promise((resolve) => {
      let blocked = 0;
      store.openDB({ onBlocked: () => blocked++ }).then(() => resolve({ blocked, opened: true }));
      setTimeout(() => resolve({ blocked, opened: false }), 1500);
    }));
    assert.equal(r.blocked, 1, 'onblocked fired: show "close other tabs" banner');
    assert.equal(r.opened, false, 'without onversionchange→close the upgrade hangs');
    // The user closes tab A, so the pending upgrade completes:
    await a.page.close();
    const v = await b.page.waitForFunction(() => new Promise((res) => {
      const r = indexedDB.open('photo-restorer'); r.onsuccess = () => { const v = r.result.version; r.result.close(); res(v); };
    }));
    assert.equal(await v.jsonValue(), 2);
  });
});

test('GOOD: old tab closes on versionchange → upgrade proceeds without being blocked', async () => {
  await withStorePages(async ({ open }) => {
    const a = await open(); const b = await open();
    await a.page.evaluate(openV1, true);
    const r = await b.page.evaluate(async () => {
      let blocked = 0;
      const db = await store.openDB({ onBlocked: () => blocked++ });
      const v = db.version; db.close(); return { blocked, v };
    });
    assert.equal(r.v, 2);
    assert.equal(r.blocked, 0);
    assert.equal(await a.page.evaluate(() => window.gotVersionChange), true, 'tab A was told to reload');
  });
});

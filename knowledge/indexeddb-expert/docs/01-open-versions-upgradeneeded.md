# Opening a database, versions and onupgradeneeded

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB, https://developer.mozilla.org/en-US/docs/Web/API/IDBFactory/open, https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/upgradeneeded_event
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/web/api/indexeddb_api/using_indexeddb/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/idbfactory/open/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/idbopendbrequest/upgradeneeded_event/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## What IndexedDB is (MDN IndexedDB API page, verbatim)
"IndexedDB is a low-level API for client-side storage of significant amounts of structured data, including files/blobs." "IndexedDB is a transactional database system, like an SQL-based Relational Database Management System (RDBMS). However, unlike SQL-based RDBMSes, which use fixed-column tables, IndexedDB is a JavaScript-based object-oriented database."

## open(name, version)
- "The second parameter to the open method is the version of the database. The version of the database determines the database schema — the object stores in the database and their structure."
- "Version numbers are integers, so the values passed are subject to rounding—for example, values of 2.1 and 2.4 are both rounded to 2. Attempting to upgrade between numbers that round to the same integer will not fire an `onupgradeneeded` event."
- "When you create a new database or increase the version number of an existing database …, the `onupgradeneeded` event will be triggered." "If the `onupgradeneeded` event exits successfully, the `onsuccess` handler of the open database request will then be triggered."
- "`onupgradeneeded` is the only place where you can alter the structure of the database. In it, you can create and delete object stores and build and remove indices."
- "You should also listen for `VersionError` errors to handle the situation where already opened apps may initiate code leading to a new attempt to open the database, but using an outdated version."

## The migration pattern (*Note (ours)*, proven in `../examples/01-schema-migration-and-blobs/`)
```js
const req = indexedDB.open('photo-restorer', 2);
req.onupgradeneeded = (e) => {
  const db = req.result, tx = req.transaction;      // the versionchange transaction
  switch (e.oldVersion) {                            // fall through: v0 → v1 → v2 …
    case 0: {
      const scans = db.createObjectStore('scans', { keyPath: 'id' });
      scans.createIndex('createdAt', 'createdAt');
      db.createObjectStore('images', { keyPath: 'id' });   // Blobs live here, not in 'scans'
    } // fall through
    case 1: {
      tx.objectStore('scans').createIndex('favorite', 'favorite');
      db.createObjectStore('settings');                    // out-of-line keys
    }
  }
};
req.onblocked = () => showBanner('Close other tabs of this app to finish updating.');
req.onerror = () => { if (req.error.name === 'VersionError') askToReload(); };
```
- Never `break` between cases: a user jumping from v0 to v2 must run every step.
- Data changes inside an upgrade use `req.transaction`; don't open a new transaction there.
- Test an upgrade from **every** old version, not just from empty.

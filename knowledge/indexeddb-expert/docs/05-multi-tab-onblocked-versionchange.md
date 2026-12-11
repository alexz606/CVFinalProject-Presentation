# Multi-tab safety: onblocked, onversionchange, close

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB#version_changes_while_a_web_app_is_open_in_another_tab, https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/blocked_event, https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/versionchange_event
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/web/api/indexeddb_api/using_indexeddb/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/idbopendbrequest/blocked_event/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/idbdatabase/versionchange_event/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- "When you call `open()` with a greater version than the actual version of the database, all other open databases must explicitly acknowledge the request before you can start making changes to the database (an `onblocked` event is fired until they are closed or reloaded)."
- "The `blocked` handler is executed when an open connection to a database is blocking a `versionchange` transaction on the same database."
- From MDN's example: "Make sure to add a handler to be notified if another page requests a version change. We must close the database. This allows the other page to upgrade the database. If you don't do this then the upgrade won't happen until the user closes the tab."
```js
db.onversionchange = (event) => {
  db.close();
  console.log("A new version of this page is ready. Please reload or close this tab!");
};
```

## Unexpected close
- MDN (Using IndexedDB, "Warning about browser shutdown"): "Each transaction on every affected database … is aborted with an `AbortError`", and the `IDBDatabase` `close` event fires. Listen to `db.onclose` and reopen lazily.

## Rules (*Note (ours)*, proven in `../examples/03-blocked-upgrade-two-tabs/`)
- **Every** connection (page *and* worker) sets `db.onversionchange = () => { db.close(); … }`.
- Every `open()` sets `onblocked` and shows "Close other tabs of Old Photo Restorer to finish updating". Never wait silently.
- Without `onversionchange` → close, the new tab's `open()` stays pending (blocked) **forever**. That is a classic "the app hangs on load" bug.
- `indexedDB.deleteDatabase()` is blocked the same way.

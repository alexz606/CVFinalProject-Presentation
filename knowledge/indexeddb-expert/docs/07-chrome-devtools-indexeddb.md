# Chrome DevTools: view and change IndexedDB data

> **Source (official):** https://developer.chrome.com/docs/devtools/storage/indexeddb
> **Read from (the file the page is generated from):** https://github.com/GoogleChrome/developer.chrome.com/blob/main/site/en/docs/devtools/storage/indexeddb/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## View (verbatim steps)
1. "Click the **Application** tab to open the **Application** panel. Expand the **IndexedDB** menu to see which databases are available." An entry like "**notes - https://mdn.github.io** represents a database, where **notes** is the name of the database and **https://mdn.github.io** is the origin that can access the database."
2. "Click a database to see its origin and version number."
3. "Click an object store to see its key-value pairs." Caution: "IndexedDB data does not update in real-time." **Total entries** is the record count; **Key generator value** "is the next available key".
4. "Click a cell in the **Value** column to expand that value."
5. "Click an index … to sort the object store according to the values of that index."
- Known limitation: "Third-party databases are not visible."

## Refresh
"IndexedDB values in the **Application** panel do not update in real-time. Click **Refresh** … or view a database and click **Refresh database** to refresh all data."

## Edit
"IndexedDB keys and values are not editable from the **Application** panel. Since DevTools has access to page context, however, you can run JavaScript code within DevTools that edits IndexedDB data." (Use Sources → Snippets.)

## Delete
- One record: select the key-value pair, then "Press the Delete key or click **Delete Selected**".
- All records in a store: "Click **Clear object store**".
- A database: view it, then "Click **Delete database**".
- Everything: "Open the **Clear storage** pane. Make sure that the **IndexedDB** checkbox is enabled. Click **Clear site data**." *(Note (ours): newer Chrome calls this pane **Storage**; the button is still **Clear site data** [verify label in current Chrome].)*

## When to use which (*Note (ours)*)
| Symptom | Fix in DevTools |
|---|---|
| "Updating…" never finishes | Close other tabs of the app (they hold an old connection). If one is still stuck: Application → IndexedDB → Delete database. |
| Library shows stale data | Click **Refresh database** (the view isn't live). |
| One corrupt scan crashes the library | Select it → Delete Selected. |
| Start over | Storage → Clear site data (this also clears the cached app shell). |

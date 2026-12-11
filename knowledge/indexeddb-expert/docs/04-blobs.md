# Storing image Blobs

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API, https://developer.mozilla.org/en-US/docs/Web/API/Blob
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/web/api/indexeddb_api/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/blob/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Facts
- IndexedDB stores "significant amounts of structured data, including files/blobs" (IndexedDB API page). Values are copied with the structured clone algorithm, so `Blob` and `File` objects can be stored directly, without base64.
- "The `Blob` interface represents a blob, which is a file-like object of immutable, raw data" (Blob page). It has `size`, `type`, and the methods `arrayBuffer()`, `bytes()`, `text()`, `stream()` and `slice()`.

## Practice for the restorer (*Note (ours)*, proven in `../examples/01-schema-migration-and-blobs/`)
- Store the original and the restored image as `Blob`s (`image/png` or `image/jpeg`) in an `images` store, keyed `scanId + ':orig'` / `':restored'`. Keep the `scans` record small (metadata, params, a thumbnail Blob), so listing the library never loads full-size images.
- Produce Blobs off the main thread: `OffscreenCanvas.convertToBlob({ type: 'image/png' })` in the worker.
- Display with `URL.createObjectURL(blob)` and `URL.revokeObjectURL()` when the view closes.
- A stored Blob read back after a **page reload** has the same `size`, `type` and bytes. The example checks this byte for byte.

---
name: library-export-import
description: "Export the scan library (single PNG download or a ZIP with JSON metadata) and import it back, so users never depend on browser storage alone. Use when building backup, download or restore-from-file features."
metadata:
  roster-id: D6
  owner: indexeddb-expert
  shared-by: [frontend-engineer]
---
# Library export / import

- Single scan: download the restored PNG via `<a download>` + an object URL.
- Whole library: ZIP with `library.json` (scans + history, no Blobs) + `images/<id>-original.png|restored.png`. Generate client-side (small, vetted zip library or a minimal STORE-only writer). No network.
- Import: validate the JSON shape and version, create new ids on collision, write each scan in its own transaction, and report progress.
- Large exports: stream or batch so the page never holds every Blob's bytes at once.

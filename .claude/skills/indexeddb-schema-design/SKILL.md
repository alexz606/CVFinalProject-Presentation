---
name: indexeddb-schema-design
description: "Design the IndexedDB schema for the scan library: scans, images (Blobs), settings and history stores, keys, indexes and record shapes. Use when adding fields, stores or queries."
metadata:
  roster-id: D1
  owner: indexeddb-expert
  shared-by: [frontend-engineer]
---
# IndexedDB schema (DB `old-photo-restorer`, version in one constant)

| Store | Key | Indexes | Value |
|---|---|---|---|
| `scans` | `id` (crypto.randomUUID) | `createdAt`, `name` | `{id, name, createdAt, updatedAt, width, height, outWidth, outHeight, source:'upload'|'webcam', params, sizeBytes, mime}` |
| `images` | `id` (= scan id) | — | `{id, original: Blob, restored: Blob, thumb: Blob}` |
| `settings` | `key` | — | `{key, value}` |
| `history` | autoIncrement | `scanId`, `at` | `{scanId, action, params, at, durationMs}` |

- Store **Blobs**, never base64. Keep big data out of `scans` so listing stays fast.
- Library list = `scans.index('createdAt').openCursor(null, 'prev')`.
- Expose a promise-based module (`js/storage.js`) that matches `docs/contracts/storage-api.md`.

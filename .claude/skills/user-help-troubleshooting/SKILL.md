---
name: user-help-troubleshooting
description: "Write the in-app Help page: how to restore, camera tips, where data lives, privacy note, and step-by-step fixes for hangs using Chrome DevTools (reload, close tabs, IndexedDB, Clear site data). Use when writing user-facing help."
metadata:
  roster-id: I1
  owner: technical-writer
  shared-by: [indexeddb-expert, ux-designer-apple-hig]
---
# User help & troubleshooting

Source: `docs/05-troubleshooting-hangs-and-devtools.md`.
Sections for `public/help.html`:
1. Restore a photo (upload, camera, presets, compare, save).
2. Your library (stored in this browser only; export to keep a backup).
3. Fixes: stuck "Preparing image engine" → hard reload; "Close other tabs" banner; storage full → delete/export; reset steps (F12 → Application → IndexedDB → Delete database; Storage → Clear site data, which **deletes everything**).
4. Privacy note and credits.
Plain language, short steps, one screenshot per DevTools step.

---
name: flows-and-states
description: "Design every user flow and state: first run, upload/drag-drop, camera capture with crop confirm, processing with progress and cancel, compare, save, library, errors, engine loading, storage full, update available. Use when specifying or implementing a screen."
metadata:
  roster-id: E5
  owner: ux-designer-apple-hig
  shared-by: [frontend-engineer, technical-writer]
---
# Flows & states (spec in `docs/design/flows.md`)

Flows: **Add** (upload · drag-drop · camera → crop confirm) → **Restore** (preset → progress → result) → **Compare** → **Save** (auto-save toggle) → **Library** (open · rename · delete · export).

Required states per screen:
| State | Must show |
|---|---|
| Engine loading | Usable UI, a "Preparing image engine…" pill; Restore disabled with a reason |
| Engine failed | Message + Retry |
| Processing | Step name + %, **Cancel** |
| Timed out / cancelled | "Stopped. Try a smaller size?" + Retry |
| Error | Plain-language cause + next step (never a raw number) |
| Empty library | Add photo / Use camera |
| Storage full | Delete / Export options; the result kept in memory |
| Update available / blocked | Banner: reload / close other tabs |
| Camera denied / none | How to enable it; upload as an alternative |

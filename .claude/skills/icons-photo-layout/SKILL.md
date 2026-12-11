---
name: icons-photo-layout
description: "Iconography and image-centric layout: before/after comparison slider, library photo grid, full-bleed viewer, simple line icons (inline SVG). Use when designing screens that show photos."
metadata:
  roster-id: E3
  owner: ui-designer-apple-liquid-glass
  shared-by: [ux-designer-apple-hig]
---
# Icons & photo layout

- Icons: inline SVG, 1.5–2 px stroke, rounded caps, 24 px grid, `currentColor`. Always pair with a label or `aria-label`.
- Library: a responsive grid (`grid-template-columns: repeat(auto-fill, minmax(160px, 1fr))`) of square thumbnails with `object-fit: cover` and lazy-loaded object URLs. Name/date in a glass caption.
- Viewer: the photo full-bleed. Glass toolbar floating at the bottom (Restore, Compare, Save, Share/Export).
- Compare: a draggable vertical divider with a glass handle. Keyboard arrows move it. Long-press/hold shows the original.
- Empty state: an illustration-free message + primary "Add a photo" and secondary "Use camera" buttons.

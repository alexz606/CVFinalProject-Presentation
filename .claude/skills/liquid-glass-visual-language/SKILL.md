---
name: liquid-glass-visual-language
description: "Apple-style Liquid Glass visual language for the web: translucent layered materials with backdrop-filter, depth, specular edges, vibrancy, light/dark, and solid fallbacks. Use when designing or implementing any surface, toolbar, sheet or control."
metadata:
  roster-id: E1
  owner: ui-designer-apple-liquid-glass
  shared-by: [frontend-engineer]
---
# Liquid Glass on the web

- Glass is for **controls and navigation** (toolbars, sheets, buttons, the before/after handle). Content (the photo) stays sharp and full-bleed, never under heavy glass.
- Material recipe (tokens): `background: color-mix(in oklab, var(--glass-tint) 55%, transparent)`; `backdrop-filter: blur(var(--glass-blur)) saturate(180%)`; a 1 px inner highlight border (`--glass-edge`); a soft shadow for elevation.
- Layers: base (photo) → glass chrome → glass sheets/popovers (more blur, more shadow).
- Motion: controls morph and scale with spring-like easing (`--ease-spring`). Respect `prefers-reduced-motion`.
- Fallbacks: no `backdrop-filter` support, or `prefers-reduced-transparency: reduce` → an opaque `--surface` colour.
- Legibility first: text on glass must meet contrast over the **worst-case** photo behind it. Add a dimming layer when needed.

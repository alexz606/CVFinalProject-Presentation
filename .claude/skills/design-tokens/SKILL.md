---
name: design-tokens
description: "Define the design system as CSS custom properties: system font stack and type scale, colour (light/dark), radii, spacing, elevation, glass material and motion tokens. Use when adding any visual value; never hard-code styles."
metadata:
  roster-id: E2
  owner: ui-designer-apple-liquid-glass
  shared-by: [frontend-engineer, ux-designer-apple-hig]
---
# Design tokens

- Source of truth: `docs/contracts/design-tokens.md` → implemented in `public/css/tokens.css` as `:root` custom properties, with dark values under `@media (prefers-color-scheme: dark)`.
- Type: `font-family: system-ui, -apple-system, "SF Pro Text", "Helvetica Neue", sans-serif`. Scale: caption 12, footnote 13, body 17, headline 17/600, title3 20, title2 22, title1 28, large-title 34.
- Spacing 4-pt grid (4, 8, 12, 16, 20, 24, 32, 44). Minimum hit target 44×44.
- Radii: 10 (controls), 16 (cards), 24 (sheets), 999 (capsules). Use concentric corners on nested shapes.
- Colour: semantic names only (`--label`, `--secondary-label`, `--fill`, `--accent`, `--destructive`, `--surface`, `--glass-tint`).
- Motion: `--dur-fast 150ms`, `--dur-base 250ms`, `--ease-spring cubic-bezier(.2,.8,.2,1.1)`.

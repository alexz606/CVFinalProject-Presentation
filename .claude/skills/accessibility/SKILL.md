---
name: accessibility
description: "Accessibility to WCAG 2.2 AA for a glass UI: contrast over photos, keyboard and screen-reader support, focus order, reduced motion and reduced transparency, alt text and live regions for progress. Use for every component and review."
metadata:
  roster-id: E6
  owner: ux-designer-apple-hig
  shared-by: [ui-designer-apple-liquid-glass, frontend-engineer, qa-test-engineer]
---
# Accessibility (WCAG 2.2 AA)

- Contrast ≥ 4.5:1 for text (3:1 for large text and UI parts), measured over the worst-case background. Glass needs a dimming layer or an opaque fallback.
- `prefers-reduced-transparency: reduce` → opaque surfaces. `prefers-reduced-motion: reduce` → no morph/scale animations.
- All actions keyboard-reachable, with a visible focus ring (`:focus-visible`). Logical tab order. Esc closes sheets.
- Semantic HTML first (`button`, `dialog`, `input type=range` for sliders, `figure/figcaption`).
- Progress: `role="status"`/`aria-live="polite"` announcing the step. Errors: `role="alert"`.
- Compare slider: `role="slider"` with `aria-valuenow`, arrow keys.
- Alt text: "Restored photo: <name>", and "Original" vs "Restored".
- Targets ≥ 44×44 px. Zoom to 200 % without loss.

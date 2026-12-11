# Design tokens (v1.1)

All visual values are CSS custom properties in `public/css/tokens.css`; `public/css/app.css` uses only these (no raw colours, no `px` font sizes; enforced by `tests/unit/tokens.test.mjs`). Owner: ui-designer-apple-liquid-glass (Sable). Consumers: frontend-engineer, technical-writer (pages).

| Group | Tokens |
|---|---|
| Type | `--font-ui` (`system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif`), `--font-title` 28px, `--font-title2` 22px, `--font-headline` 17px semibold, `--font-body` 17px, `--font-callout` 15px, `--font-footnote` 13px, `--weight-regular` 400, `--weight-semibold` 600 |
| Colour (light / dark via `prefers-color-scheme`) | `--label`, `--label-secondary`, `--surface`, `--surface-secondary`, `--accent-fill`, `--on-accent`, `--accent-text`, `--danger-text`, `--danger-fill`, `--success-text`, `--separator`, `--scrim` (black at 0.6), `--on-scrim` (text on the scrim), `--media-well` (letterbox behind photo and video) |
| Glass | `--glass-tint` (opaque colour), `--glass-alpha` 72%, `--glass-blur` 20px, `--glass-saturate` 180%, `--glass-edge` (1px inner specular ring) |
| Shape | `--radius-card` 18px, `--radius-bar` 22px, `--radius-control` 12px, `--radius-pill` 999px, `--hit` 44px |
| Space | `--space-1` 4px, `--space-2` 8px, `--space-3` 12px, `--space-4` 16px, `--space-6` 24px, `--space-8` 32px |
| Sizes | `--icon-md` 20px, `--icon-xl` 48px, `--check-size` 22px, `--dot-size` 10px, `--grip-w` 44px, `--grip-h` 28px, `--handle-w` 2px, `--ring-w` 3px |
| Elevation | `--shadow-glass`, `--shadow-card` |
| Motion | `--dur-fast` 150ms, `--dur-med` 250ms, `--ease` `cubic-bezier(.2,.8,.2,1)`, `--ease-spring` `cubic-bezier(.2,.8,.2,1.1)`; transitions and animations off under `prefers-reduced-motion: reduce` |

## Glass recipe (`.glass`)

```css
.glass { background: var(--surface); box-shadow: var(--shadow-glass), inset 0 0 0 1px var(--glass-edge); }
@supports (backdrop-filter: blur(1px)) {
  .glass { background: color-mix(in srgb, var(--glass-tint) var(--glass-alpha), transparent);
           backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate)); }
}
@media (prefers-reduced-transparency: reduce) { .glass { background: var(--surface); backdrop-filter: none; } }
@media (forced-colors: active) { .glass, .btn-secondary, .tag { border: 1px solid CanvasText; } }
```

Rule: text on glass is `--label` only. `.glass` re-maps `--label-secondary` and `--accent-text` to `--label`, because secondary text on light glass over a black photo is about 2.5:1. Tag text uses `--on-scrim` on `--scrim`.

## Contrast checks (`tests/unit/tokens.test.mjs`)
Every text pair in light and dark (4.5:1), `--label` on the glass tint blended over a black and over a white photo, `--on-scrim` on the scrim over black and white, scrim alpha >= 0.6, and the `.glass` token re-map.

## Component hooks (markup owned by frontend-engineer)
- `.compare` is the slider (`role="slider"`, focusable). Set `--pos` (unitless 0-100) on it; the clip, the 2px `.compare-handle` line and the 44x28 `.compare-grip` capsule follow it. Handle and tags show only when `body[data-view="done"]`. Focus ring: `.compare:focus-visible` (two-tone inset).
- `.toast`: `pointer-events: none`; an `<a>` inside is clickable. Fixed at the bottom; the footer reserves room so it never hides controls.
- `dialog` (reset and delete): shared style. `details.engine-details`: footnote disclosure.
- At 600px and below the toolbar is not sticky and is one compact row.

# Design tokens (frozen for v1)

All visual values are CSS custom properties in `public/css/tokens.css`; `public/css/app.css` uses only these. Owner: ui-designer-apple-liquid-glass (Sable). Consumers: frontend-engineer, technical-writer (pages). Contrast pairs are checked by `tests/unit/tokens.test.mjs` (WCAG 2.2 AA: 4.5:1 text, 3:1 icons).

| Group | Tokens |
|---|---|
| Type | `--font-ui` (system stack: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif`), `--font-title` 28px, `--font-headline` 17px semibold, `--font-body` 17px, `--font-footnote` 13px, `--weight-regular` 400, `--weight-semibold` 600 |
| Colour (light / dark via `prefers-color-scheme`) | `--label`, `--label-secondary`, `--surface`, `--surface-secondary`, `--accent-fill`, `--on-accent`, `--accent-text`, `--danger-text`, `--danger-fill`, `--success-text`, `--scrim`, `--separator`, `--glass-tint` |
| Shape | `--radius-card` 18px, `--radius-bar` 22px, `--radius-control` 12px, `--hit` 44px |
| Space | `--space-1` 4px, `--space-2` 8px, `--space-3` 12px, `--space-4` 16px, `--space-6` 24px, `--space-8` 32px |
| Elevation | `--shadow-glass`, `--shadow-card` |
| Glass | `.glass`: `background: var(--glass-tint); backdrop-filter: blur(20px) saturate(180%)`, 1px inner specular edge; solid `--surface-secondary` fallback when `backdrop-filter` is unsupported or `prefers-reduced-transparency: reduce` |
| Motion | `--dur-fast` 150ms, `--dur-med` 250ms, `--ease` `cubic-bezier(.2,.8,.2,1)`; all transitions off under `prefers-reduced-motion: reduce` |

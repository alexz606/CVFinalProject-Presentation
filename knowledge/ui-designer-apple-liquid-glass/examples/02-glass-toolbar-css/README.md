# Example 02: a regular-glass toolbar with every fallback

**What good looks like** (`../../docs/01-liquid-glass-and-materials.md`, `../../docs/05-motion-and-transparency.md`, `../../docs/06-buttons-toolbars-icons-layout.md`)
- Glass only on the **controls layer** (the toolbar). The photo is content and stays unglassed.
- All values come from tokens (`public/tokens.css`). Dark mode follows the system; there is no toggle.
- Fallbacks: `@supports not (backdrop-filter)` → solid; `prefers-reduced-transparency: reduce` → solid with no blur; `prefers-reduced-motion: reduce` → 0 ms transitions.
- 44×44 px hit targets, 17 px body text, monochrome SVG glyphs, an accessible name on every icon button, one prominent accent button.

Files: `public/index.html`, `public/tokens.css`, `public/glass.css`, `glass-toolbar.test.mjs`.

The test (headless Chromium) checks the computed styles in light mode, in dark mode + Reduce Motion, and in dark mode + **Reduce Transparency**. Reduce Transparency is emulated through the Chrome DevTools Protocol (`Emulation.setEmulatedMedia`), because Playwright has no option for it. It also checks contrast on the solid fallback.
`light.png` / `dark.png` were rendered by this test with `SAVE_SCREENSHOTS=1`.

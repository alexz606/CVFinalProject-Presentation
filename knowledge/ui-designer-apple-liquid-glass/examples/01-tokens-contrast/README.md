# Example 01: semantic colour tokens with a contrast gate

**What good looks like** (`../../docs/02-color-and-contrast.md`, `../../docs/04-dark-mode-and-appearance.md`)
- Tokens are **semantic** (`label`, `surface`, `accent-fill`, `on-accent`) and come in a **light and a dark** set. There is no in-app theme switch.
- Every foreground/background pair is **computed**, not eyeballed, with the WCAG formula. The thresholds come from the HIG table (4.5:1 up to 17 pt; 3:1 for 18 pt+, bold, and icons).
- Text on translucent glass is checked against the **worst-case photos** (pure black and pure white) behind it.

Files: `contrast.mjs` (formula, compositing, `minDim`), `tokens.json`, `tokens.test.mjs` (Node).

**Findings the test locks in** (each changed a token):
| Finding | Consequence |
|---|---|
| HIG's 35% dim behind clear glass over a white photo gives white text only 2.44:1 | Clear glass over photos carries **icons only**, with a ≥42% dim; text needs ≥54% |
| A dark glass tint of 62% over a white photo gives 4.40:1 | Dark `glass-tint` alpha raised to **0.72** (6.17:1) |
| `#0071e3` as text on `#1c1c1e` gives 3.62:1 | Separate dark `accent-text` `#4da3ff` (6.48:1) |
| White on `#0a84ff` gives 3.65:1 | That fill is allowed only behind **bold** labels; we use `#0071e3` (4.70:1) |

// WCAG 2.2 AA contrast of the design tokens in light and dark (owner: ui-designer-apple-liquid-glass).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync('public/css/tokens.css', 'utf8');
const block = (re) => Object.fromEntries([...(re.exec(css)?.[1] ?? '').matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const light = block(/:root\s*\{([\s\S]*?)\n\}/);
const dark = { ...light, ...block(/prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([\s\S]*?)\}/) };
const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const PAIRS = [
  ['label', 'surface', 4.5], ['label', 'surface-secondary', 4.5], ['label-secondary', 'surface', 4.5], ['label-secondary', 'surface-secondary', 4.5],
  ['on-accent', 'accent-fill', 4.5], ['accent-text', 'surface', 4.5], ['accent-text', 'surface-secondary', 4.5], ['danger-text', 'surface', 4.5],
  ['success-text', 'surface', 4.5], ['on-accent', 'danger-fill', 4.5],
];

for (const [name, theme] of [['light', light], ['dark', dark]]) {
  test(`${name} theme meets WCAG AA for every text pair`, () => {
    for (const [fg, bg, min] of PAIRS) {
      assert.ok(theme[fg] && theme[bg], `missing token ${fg}/${bg}`);
      const r = ratio(theme[fg], theme[bg]);
      assert.ok(r >= min, `${name}: ${fg} on ${bg} = ${r.toFixed(2)}:1 < ${min}:1`);
    }
  });
}

test('app.css uses tokens, not raw colours (except white text on the photo scrim and the black video well)', () => {
  const app = fs.readFileSync('public/css/app.css', 'utf8');
  const raw = [...app.matchAll(/#[0-9a-f]{3,6}\b/gi)].map((m) => m[0].toLowerCase());
  assert.deepEqual([...new Set(raw)].sort(), ['#000', '#fff']);
});

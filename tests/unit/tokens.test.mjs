// WCAG 2.2 AA contrast of the design tokens in light and dark (owner: ui-designer-apple-liquid-glass).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync('public/css/tokens.css', 'utf8');
const block = (re) => Object.fromEntries([...(re.exec(css)?.[1] ?? '').matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]));
const raw = (re, name) => (re.exec(css)?.[1] ?? '').match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();
const light = block(/:root\s*\{([\s\S]*?)\n\}/);
const dark = { ...light, ...block(/prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([\s\S]*?)\}/) };
const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const PAIRS = [
  ['label', 'surface', 4.5], ['label', 'surface-secondary', 4.5], ['label-secondary', 'surface', 4.5], ['label-secondary', 'surface-secondary', 4.5],
  ['on-accent', 'accent-fill', 4.5], ['accent-text', 'surface', 4.5], ['accent-text', 'surface-secondary', 4.5], ['danger-text', 'surface', 4.5],
  ['success-text', 'surface', 4.5], ['on-accent', 'danger-fill', 4.5],
];

// ---- text over glass over a photo (worst cases: pure black and pure white photo; blur ignored, which is the safe side) ----
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const over = (fg, a, bg) => hex(rgb(fg).map((v, i) => v * a + rgb(bg)[i] * (1 - a)));
const darkBlock = /prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([\s\S]*?)\}/;
const alpha = (re, fallbackRe) => parseFloat(raw(re, 'glass-alpha') ?? raw(fallbackRe, 'glass-alpha')) / 100;
const scrimA = parseFloat(/--scrim:\s*rgb\(0 0 0 \/ ([\d.]+)\)/.exec(css)[1]);
const rootRe = /:root\s*\{([\s\S]*?)\n\}/;
const GLASS = { light: { a: alpha(rootRe, rootRe) }, dark: { a: alpha(darkBlock, rootRe) } };

for (const [name, theme] of [['light', light], ['dark', dark]]) {
  test(`${name}: --label on glass over a black and a white photo is >= 4.5:1`, () => {
    for (const photo of ['#000000', '#ffffff']) {
      const bg = over(theme['glass-tint'], GLASS[name].a, photo);
      const r = ratio(theme.label, bg);
      assert.ok(r >= 4.5, `${name}: label on glass over ${photo} = ${r.toFixed(2)}:1`);
    }
  });
  test(`${name}: on-scrim tag text over a black and a white photo is >= 4.5:1`, () => {
    for (const photo of ['#000000', '#ffffff']) {
      const r = ratio(theme['on-scrim'], over('#000000', scrimA, photo));
      assert.ok(r >= 4.5, `${name}: tag over ${photo} = ${r.toFixed(2)}:1`);
    }
  });
  test(`${name}: --label-secondary and --accent-text are NOT usable on glass (documented failure), so .glass must override them`, () => {
    const bg = over(theme['glass-tint'], GLASS[name].a, name === 'light' ? '#000000' : '#ffffff');
    const worst = Math.min(ratio(theme['label-secondary'], bg), ratio(theme['accent-text'], bg));
    if (worst < 4.5) {
      const app = fs.readFileSync('public/css/app.css', 'utf8');
      assert.match(app, /\.glass\s*\{[^}]*--label-secondary:\s*var\(--label\)[^}]*--accent-text:\s*var\(--label\)/);
    }
  });
}

test('scrim is at least 0.6 and the glass tokens exist', () => {
  assert.ok(scrimA >= 0.6);
  for (const t of ['glass-blur', 'glass-saturate', 'glass-edge', 'glass-tint', 'glass-alpha', 'ease-spring', 'on-scrim', 'font-title2', 'font-callout']) assert.ok(new RegExp(`--${t}:`).test(css), `missing --${t}`);
  assert.match(css, /--font-ui:\s*system-ui/);
});

for (const [name, theme] of [['light', light], ['dark', dark]]) {
  test(`${name} theme meets WCAG AA for every text pair`, () => {
    for (const [fg, bg, min] of PAIRS) {
      assert.ok(theme[fg] && theme[bg], `missing token ${fg}/${bg}`);
      const r = ratio(theme[fg], theme[bg]);
      assert.ok(r >= min, `${name}: ${fg} on ${bg} = ${r.toFixed(2)}:1 < ${min}:1`);
    }
  });
}

test('app.css has no raw colours and no px font sizes', () => {
  const app = fs.readFileSync('public/css/app.css', 'utf8');
  assert.deepEqual([...new Set([...app.matchAll(/#[0-9a-f]{3,6}\b/gi)].map((m) => m[0]))], []);
  assert.deepEqual([...app.matchAll(/\brgba?\(/g)], []);
  assert.deepEqual([...app.matchAll(/font-size:\s*\d+px/g)], []);
  assert.match(app, /forced-colors: active/);
  assert.match(app, /prefers-reduced-transparency: reduce/);
  assert.match(app, /prefers-reduced-motion: reduce/);
});

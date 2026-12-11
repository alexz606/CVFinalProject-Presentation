// WCAG 2.2 relative luminance + contrast ratio (definitions quoted in ../../docs/02-color-and-contrast.md),
// plus alpha compositing so we can check text on translucent glass over any photo.
export function parseColor(c) {
  let m = /^#([0-9a-f]{6})$/i.exec(c);
  if (m) { const n = parseInt(m[1], 16); return { r: n >> 16, g: (n >> 8) & 255, b: n & 255, a: 1 }; }
  m = /^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*(?:\/\s*([\d.]+))?\s*\)$/.exec(c);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  throw new Error(`unsupported colour ${c}`);
}
const channel = (v8) => { const s = v8 / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
export const luminance = ({ r, g, b }) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
export function over(top, bottom) {        // source-over compositing (8-bit, sRGB, like the browser)
  const a = top.a;
  return { r: top.r * a + bottom.r * (1 - a), g: top.g * a + bottom.g * (1 - a), b: top.b * a + bottom.b * (1 - a), a: 1 };
}
export function contrast(fg, bg) {
  let F = typeof fg === 'string' ? parseColor(fg) : fg;
  const B = typeof bg === 'string' ? parseColor(bg) : bg;
  if (F.a < 1) F = over(F, B);
  const [l1, l2] = [luminance(F), luminance(B)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
// HIG Accessibility table: up to 17 pt → 4.5; 18 pt+ or bold → 3. Non-text UI (WCAG 1.4.11) → 3.
export const required = ({ kind = 'text', sizePt = 17, bold = false } = {}) =>
  kind === 'icon' ? 3 : (sizePt >= 18 || bold ? 3 : 4.5);
// Smallest black dimming alpha that makes `fg` reach `ratio` over the worst-case (white) photo.
export function minDim(fg, ratio, photo = '#ffffff') {
  for (let a = 0; a <= 1.0001; a += 0.01) {
    if (contrast(fg, over({ r: 0, g: 0, b: 0, a }, parseColor(photo))) >= ratio) return Math.round(a * 100) / 100;
  }
  return null;
}

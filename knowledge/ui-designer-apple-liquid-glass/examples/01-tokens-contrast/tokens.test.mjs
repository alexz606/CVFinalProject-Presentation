import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { contrast, required, minDim, over, parseColor } from './contrast.mjs';

const tokens = JSON.parse(fs.readFileSync(new URL('./tokens.json', import.meta.url)));

test('the WCAG formula matches known anchor values', () => {
  assert.equal(contrast('#ffffff', '#000000').toFixed(2), '21.00');
  assert.equal(contrast('#777777', '#777777'), 1);
  assert.equal(contrast('#767676', '#ffffff').toFixed(2), '4.54');  // well-known "lightest AA grey on white"
});

for (const mode of ['light', 'dark']) {
  test(`${mode}: every token pair meets the HIG/WCAG minimum`, () => {
    const t = tokens[mode];
    for (const { fg, bg, kind } of tokens.pairs) {
      const ratio = contrast(t[fg], t[bg]);
      assert.ok(ratio >= required({ kind }), `${mode} ${fg} on ${bg} = ${ratio.toFixed(2)} < ${required({ kind })}`);
    }
  });
  test(`${mode}: label on regular glass stays ≥ 4.5:1 over BOTH a black and a white photo`, () => {
    const t = tokens[mode];
    for (const photo of ['#000000', '#ffffff']) {
      const bg = over(parseColor(t['glass-tint']), parseColor(photo));
      const ratio = contrast(t.label, bg);
      assert.ok(ratio >= 4.5, `${mode} label on glass over ${photo} = ${ratio.toFixed(2)}`);
    }
  });
}

test('findings that shaped the tokens (kept as regression checks)', () => {
  // HIG suggests a 35% dim behind clear glass; over a white photo that is not enough for text.
  const dim35 = over({ r: 0, g: 0, b: 0, a: 0.35 }, parseColor('#ffffff'));
  assert.ok(contrast('#ffffff', dim35) < 3, 'white on 35% dim over white ≈ 2.44:1');
  assert.equal(minDim('#ffffff', 4.5), 0.54, 'text on clear glass needs ≥54% dim');
  assert.equal(minDim('#ffffff', 3), 0.42, 'icons on clear glass need ≥42% dim');
  // A 62% dark tint fails over a white photo → we use 72%.
  assert.ok(contrast('#f5f5f7', over(parseColor('rgb(28 28 30 / 0.62)'), parseColor('#ffffff'))) < 4.5);
  // Light-mode accent as TEXT on the dark surface fails → separate dark accent-text token.
  assert.ok(contrast('#0071e3', '#1c1c1e') < 4.5);
  // #0a84ff with white text: 3.65:1 → only OK for bold / 18pt+ labels.
  const r = contrast('#ffffff', '#0a84ff');
  assert.ok(r < 4.5 && r >= required({ bold: true }));
});

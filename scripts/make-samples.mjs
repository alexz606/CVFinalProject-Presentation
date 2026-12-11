// Generate the two licence-clean SYNTHETIC sample photos (no real people or places).
// Writes public/samples/sample-portrait.jpg and sample-street.jpg (damaged: sepia, blur, grain, scratches,
// dust) and the clean ground truth tests/fixtures/*-clean.png used by the quality test.
// Deterministic (seeded RNG): node scripts/make-samples.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadCv, writeImage } from '../tests/helpers/cv.mjs';

const cv = await loadCv();
let seed = 1234567;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const S = (v) => new cv.Scalar(v, v, v, 255);

function portrait(W, H) {
  const m = new cv.Mat(H, W, cv.CV_8UC1, S(0));
  for (let y = 0; y < H; y++) m.row(y).setTo(S(150 + 70 * (y / H)));           // studio backdrop gradient
  cv.ellipse(m, new cv.Point(W / 2, H * 0.98), new cv.Size(W * 0.42, H * 0.38), 0, 180, 360, S(45), -1); // shoulders (dark coat)
  cv.rectangle(m, new cv.Point(W * 0.44, H * 0.52), new cv.Point(W * 0.56, H * 0.66), S(175), -1);      // neck
  cv.ellipse(m, new cv.Point(W / 2, H * 0.40), new cv.Size(W * 0.16, H * 0.19), 0, 0, 360, S(190), -1); // face
  cv.ellipse(m, new cv.Point(W / 2, H * 0.30), new cv.Size(W * 0.18, H * 0.12), 0, 180, 360, S(60), -1); // hair
  for (const dx of [-0.06, 0.06]) cv.circle(m, new cv.Point(W / 2 + dx * W, H * 0.39), Math.round(W * 0.015), S(50), -1); // eyes
  cv.ellipse(m, new cv.Point(W / 2, H * 0.48), new cv.Size(W * 0.05, H * 0.015), 0, 0, 180, S(110), 2);  // mouth
  cv.line(m, new cv.Point(W / 2, H * 0.62), new cv.Point(W / 2, H * 0.95), S(200), 3);                   // shirt line
  for (let i = 0; i < 4; i++) cv.circle(m, new cv.Point(W / 2 + 10, H * (0.68 + i * 0.07)), 4, S(210), -1); // buttons
  return m;
}

function street(W, H) {
  const m = new cv.Mat(H, W, cv.CV_8UC1, S(0));
  for (let y = 0; y < H; y++) m.row(y).setTo(S(y < H * 0.45 ? 215 - 25 * (y / H) : 120 + 40 * (y / H))); // sky / road
  const xs = [0, 0.18, 0.33, 0.55, 0.72, 0.86, 1];
  for (let i = 0; i < xs.length - 1; i++) {                                      // building facades with windows
    const x0 = xs[i] * W, x1 = xs[i + 1] * W - 4, top = H * (0.12 + 0.18 * rnd()), tone = 70 + 60 * rnd();
    cv.rectangle(m, new cv.Point(x0, top), new cv.Point(x1, H * 0.62), S(tone), -1);
    for (let y = top + 14; y < H * 0.58; y += 26) for (let x = x0 + 10; x < x1 - 14; x += 22)
      cv.rectangle(m, new cv.Point(x, y), new cv.Point(x + 10, y + 14), S(tone > 100 ? 40 : 190), -1);
  }
  cv.line(m, new cv.Point(0, H * 0.62), new cv.Point(W, H * 0.62), S(60), 3);     // kerb
  for (let i = 0; i < 6; i++) {                                                   // people and a cart
    const x = W * (0.1 + 0.15 * i), y = H * (0.7 + 0.2 * rnd());
    cv.ellipse(m, new cv.Point(x, y - 34), new cv.Size(6, 7), 0, 0, 360, S(40), -1);
    cv.rectangle(m, new cv.Point(x - 7, y - 27), new cv.Point(x + 7, y), S(35), -1);
  }
  cv.rectangle(m, new cv.Point(W * 0.6, H * 0.74), new cv.Point(W * 0.78, H * 0.84), S(50), -1);
  for (const cx of [0.63, 0.75]) cv.circle(m, new cv.Point(W * cx, H * 0.86), 12, S(30), 3);
  return m;
}

function age(clean) {                                   // returns a new damaged grey Mat
  const W = clean.cols, H = clean.rows;
  const d = new cv.Mat(); cv.GaussianBlur(clean, d, new cv.Size(0, 0), 1.6);   // soft focus
  const noise = new cv.Mat(H, W, cv.CV_8UC1);
  for (let i = 0; i < noise.data.length; i++) noise.data[i] = 128 + Math.round((rnd() + rnd() + rnd() - 1.5) * 18);
  cv.addWeighted(d, 1, noise, 1, -128, d);                                      // film grain
  for (let i = 0; i < 9; i++) {                                                 // scratches: long thin lines
    const x = rnd() * W, y = rnd() * H * 0.3, len = H * (0.3 + 0.5 * rnd()), ang = (rnd() - 0.5) * 0.5;
    cv.line(d, new cv.Point(x, y), new cv.Point(x + Math.sin(ang) * len, y + Math.cos(ang) * len), S(i % 3 ? 235 : 25), 1, cv.LINE_AA);
  }
  for (let i = 0; i < 60; i++) cv.circle(d, new cv.Point(rnd() * W, rnd() * H), 1 + Math.round(rnd() * 2), S(rnd() < 0.7 ? 240 : 20), -1); // dust
  noise.delete();
  return d;
}

function sepia(gray) {                                  // grey -> warm brown RGB
  const rgb = new cv.Mat(gray.rows, gray.cols, cv.CV_8UC3);
  const g = gray.data, o = rgb.data;
  for (let i = 0; i < g.length; i++) { const v = g[i]; o[3 * i] = Math.min(255, v * 1.07 + 18); o[3 * i + 1] = Math.min(255, v * 0.93 + 12); o[3 * i + 2] = Math.min(255, v * 0.72 + 6); }
  return rgb;
}

fs.mkdirSync(path.join(ROOT, 'public/samples'), { recursive: true });
fs.mkdirSync(path.join(ROOT, 'tests/fixtures'), { recursive: true });
for (const [name, make, W, H] of [['portrait', portrait, 480, 600], ['street', street, 640, 440]]) {
  const clean = make(W, H), damaged = age(clean), cleanRGB = sepia(clean), damagedRGB = sepia(damaged);
  await writeImage(damagedRGB, path.join(ROOT, `public/samples/sample-${name}.jpg`));
  await writeImage(cleanRGB, path.join(ROOT, `tests/fixtures/sample-${name}-clean.png`));
  for (const x of [clean, damaged, cleanRGB, damagedRGB]) x.delete();
  console.log('wrote sample', name);
}

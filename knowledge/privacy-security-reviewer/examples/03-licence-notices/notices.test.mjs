import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkNotices } from './check-notices.mjs';

const site = fileURLToPath(new URL('./site/public/', import.meta.url));
const pkg = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../../../.cache/opencv.package.json', import.meta.url))));
const expected = { '/vendor/opencv-4.12.0.js': { licence: pkg.license, version: pkg.version.split('-')[0] } };

function siteCopy(mutate) {                         // temp copy of the site with a (fake, empty) vendor file
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notices-'));
  fs.cpSync(site, dir, { recursive: true });
  fs.mkdirSync(path.join(dir, 'vendor'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'vendor', 'opencv-4.12.0.js'), '');
  mutate?.(dir);
  return dir;
}

test('the shipped package really is Apache-2.0, and our notices match it', () => {
  assert.equal(pkg.name, '@techstark/opencv-js');
  assert.equal(pkg.license, 'Apache-2.0');
  const dir = siteCopy();
  assert.deepEqual(checkNotices(dir, { expected }), []);
  fs.rmSync(dir, { recursive: true });
});

test('missing rows, missing licence text and an unlisted model file are caught', () => {
  const dir = siteCopy((d) => {
    fs.rmSync(path.join(d, 'licenses'), { recursive: true });
    fs.mkdirSync(path.join(d, 'models')); fs.writeFileSync(path.join(d, 'models', 'sr-x2-1.0.0.onnx'), '');
  });
  const p = checkNotices(dir, { expected });
  assert.ok(p.includes('/vendor/opencv-4.12.0.js: licence text /licenses/opencv-LICENSE.txt is not shipped (Apache-2.0 §4a)'));
  assert.ok(p.includes('/models/sr-x2-1.0.0.onnx: not listed in THIRD_PARTY_NOTICES.md'));
  fs.rmSync(dir, { recursive: true });
});

test('a version bump without updating the notices is caught', () => {
  const dir = siteCopy((d) => fs.renameSync(path.join(d, 'vendor', 'opencv-4.12.0.js'), path.join(d, 'vendor', 'opencv-4.13.0.js')));
  assert.ok(checkNotices(dir).includes('/vendor/opencv-4.13.0.js: not listed in THIRD_PARTY_NOTICES.md'));
  fs.rmSync(dir, { recursive: true });
});

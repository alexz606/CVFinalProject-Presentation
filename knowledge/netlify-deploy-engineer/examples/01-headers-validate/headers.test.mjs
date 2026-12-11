import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { validateSite, loadHeaders, rulesFor } from './validate-headers.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const good = here('./site/public/_headers');

test("our _headers passes Netlify's parser and every project rule", async () => {
  const { headers, problems } = await validateSite({ headersFile: good, vendorFiles: ['/vendor/opencv-4.12.0.js'] });
  assert.deepEqual(problems, []);
  assert.equal(headers.length, 7);
  const vendor = rulesFor(headers, '/vendor/opencv-4.12.0.js').map((h) => h.values['Cache-Control']).filter(Boolean);
  assert.deepEqual(vendor, ['public, max-age=31536000, immutable']);
});

test('parser errors and wrong caching are caught (note: indentation is optional, so a header just attaches to the path above it)', async () => {
  const { problems } = await validateSite({ headersFile: here('./fixtures/bad-order.headers'), vendorFiles: ['/vendor/opencv.js'] });
  assert.ok(problems.includes('parser: Path should come before header "X-Orphan"'), problems.join('\n'));
  assert.ok(problems.includes('parser: Could not parse header line 4:'), 'X-Empty has no value');
  assert.ok(problems.includes("/js/*: 'immutable' outside /vendor or /models (those names change only with a new version)"));
});

test('a CSP on /* overlaps the worker rule → flagged', async () => {
  const { problems } = await validateSite({ headersFile: here('./fixtures/csp-everywhere.headers'), vendorFiles: ['/vendor/opencv.js'] });
  assert.ok(problems.includes('/js/cv-worker.js: expected exactly 1 CSP rule, got 2'));
  assert.ok(problems.includes('/vendor/opencv.js: immutable but no version in the file name'));
});

test('netlify.toml [[headers]] for the same path+header: parser keeps both, toml LAST (it wins), validator flags it', async () => {
  const { headers, errors } = await loadHeaders({ headersFile: good, netlifyConfigPath: here('./fixtures/netlify.toml') });
  assert.deepEqual(errors, []);
  const cc = rulesFor(headers, '/vendor/opencv-4.12.0.js').map((h) => h.values['Cache-Control']).filter(Boolean);
  assert.deepEqual(cc, ['public, max-age=31536000, immutable', 'no-store'], '_headers rules first, netlify.toml rules after');
  const { problems } = await validateSite({ headersFile: good, netlifyConfigPath: here('./fixtures/netlify.toml') });
  assert.ok(problems.includes('/vendor/*: Cache-Control defined twice; the later rule (netlify.toml) wins. Keep headers in one file'));
});

# Node.js test runner (node:test)

> **Source (official):** https://nodejs.org/api/test.html
> **Read from (the file the page is generated from):** https://github.com/nodejs/node/blob/main/doc/api/test.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- "The Node.js test runner can be invoked from the command line by passing the `--test` flag." "By default, Node.js will run all files matching these patterns: `**/*.test.{cjs,mjs,js}` …"
- "The test context's `test()` method allows subtests to be created." "`await` is used to ensure that both subtests have completed. This is necessary because tests do not wait for their subtests to complete."
- "The `--test-name-pattern` command-line option can be used to only run tests whose name matches the provided pattern."

## How we use it (*Note (ours)*)
- `node --test 'tests/unit/**/*.test.mjs'`. Pass **files or globs**. On Node 22, `node --test some/dir` treats the directory as a file and fails (we hit this).
- `import { test } from 'node:test'; import assert from 'node:assert/strict';`. Use `assert.deepEqual` for arrays/objects. Every test is independent.
- Machine-readable output for CI: `--test-reporter=tap` (or `junit` with `--test-reporter-destination`). `knowledge/run-examples.mjs` uses TAP.
- Pipeline unit tests load the **same** opencv.js file the app ships (via `OPENCV_JS=public/vendor/opencv-<ver>.js`), so Node and the browser run identical Wasm.

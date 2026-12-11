# Example 01: a module, its memory, and why old views go stale

**What good looks like**
- Compile once, instantiate many times; the `Module` is stateless and reusable (`../../docs/02-modules-instances-loading.md`).
- JS and Wasm share bytes through `memory.buffer`, with no copy.
- After `memory.grow()` (which opencv.js does on its own when Mats need room), **every old typed-array view is detached**. Make a fresh view after every call (`../../docs/04-memory.md`).
- Know the error types: `CompileError` (bad bytes), `LinkError` (an import is missing), `RangeError` (grow past the maximum).

Files: `tiny-wasm.mjs` (a 100-byte hand-assembled module exporting `mem`, `add`, `sum`; WAT in the comment), `tiny-wasm.test.mjs` (Node, 4 tests).

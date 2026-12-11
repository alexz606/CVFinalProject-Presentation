# WebAssembly.Memory: pages, growth, detached buffers

> **Source (official):** https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Memory and .../Memory/grow
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/webassembly/reference/javascript_interface/memory/index.md, https://github.com/mdn/content/blob/main/files/en-us/webassembly/reference/javascript_interface/memory/grow/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Facts (verbatim)
- `grow()`: "Increases the size of the memory instance by a specified number of WebAssembly pages (each one is 64KiB in size). Detaches the previous `buffer`."
- Return value: "The previous size of the memory, in units of WebAssembly pages."
- Exception: `RangeError` "If the current size added with `delta` exceeds the Memory instance's maximum size capacity."
- "Every call to `grow` will detach any references to the old `buffer`, even for `grow(0)`! Detachment means that the `ArrayBuffer`'s `byteLength` becomes zero, and it no longer has bytes accessible to JavaScript."

```js
const memory = new WebAssembly.Memory({ initial: 1, maximum: 10 });
const bytesPerPage = 64 * 1024;
console.log(memory.buffer.byteLength / bytesPerPage); // "1"
console.log(memory.grow(1));                          // "1"
console.log(memory.buffer.byteLength / bytesPerPage); // "2"
```

## Why this matters for opencv.js (*Note (ours), verified on the 4.12 npm build*)
- opencv.js starts at **128 MiB** (`TOTAL_MEMORY`), may grow (`ALLOW_MEMORY_GROWTH`) up to **1 GiB**, and **never shrinks**. Deleting Mats frees space *inside* the heap; the heap itself stays at its peak size until the worker is terminated.
- `mat.data` is a typed-array **view on the heap**. After any heap growth, an old view is detached and reads as empty. Rule: read `mat.data` right after the call that filled it, and copy it out (`new Uint8ClampedArray(mat.data)`) before the next `cv.*` call.
- A worker that has bloated its heap can be **terminated and restarted** to give the memory back to the OS. That is the "Reset engine" recovery step.
- Proven in `../examples/01-module-memory-basics/` (grow returns the old size, the old buffer detaches, `RangeError` past the maximum).

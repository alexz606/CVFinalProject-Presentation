# Modules, instances and the JavaScript API

> **Source (official):** https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Using_the_JavaScript_API, https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Module, https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiate_static
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/webassembly/guides/using_the_javascript_api/index.md, https://github.com/mdn/content/blob/main/files/en-us/webassembly/reference/javascript_interface/module/index.md, https://github.com/mdn/content/blob/main/files/en-us/webassembly/reference/javascript_interface/instantiate_static/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Two overloads of `WebAssembly.instantiate()` (MDN)
- `WebAssembly.instantiate(bufferSource, importObject)`: compiles **and** instantiates. Resolves to `{ module, instance }`.
- `WebAssembly.instantiate(module, importObject)`: takes an already compiled `WebAssembly.Module`. Resolves to just an `Instance`. This is the form to use when a Module has been sent to a worker.

## `WebAssembly.Module`
- A `Module` "contains stateless WebAssembly code that has already been compiled by the browser — this can be efficiently shared with Workers, and instantiated multiple times." (MDN, Module page)
- `new WebAssembly.Module(bytes)` compiles **synchronously**. Browsers restrict how big this can be on the main thread; prefer `compile()`/`compileStreaming()` *(Note (ours): Chromium refuses synchronous compiles over 8 MB on the main thread [verify exact limit])*.

## Exports and imports
- `instance.exports` holds the exported functions, memories, tables and globals.
- The `importObject` supplies what the module imports, by two-level name (`{ env: { memory, log } }`). A missing import makes instantiation reject with a `LinkError`.

## Example from MDN (verbatim)
```js
const importObject = { my_namespace: { imported_func: (arg) => console.log(arg) } };
WebAssembly.instantiateStreaming(fetch("simple.wasm"), importObject).then(
  (obj) => obj.instance.exports.exported_func(),
);
```

## How opencv.js relates (*Note (ours)*)
- The prebuilt opencv.js is built with `SINGLE_FILE`: the `.wasm` bytes are base64-inlined in the JS file. The glue decodes them and calls `WebAssembly.instantiate(bytes, imports)` itself. So **no separate `.wasm` request is made**, and you never call these APIs directly for OpenCV.
- A custom build with `--disable_single_file` emits `opencv_js.wasm`. That file then needs the `application/wasm` MIME type (see note 03) and must sit next to the JS (or be located with `locateFile`).
- Proven in `../examples/01-module-memory-basics/`.

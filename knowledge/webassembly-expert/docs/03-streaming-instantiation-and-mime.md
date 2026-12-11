# Streaming instantiation and the application/wasm MIME type

> **Source (official):** https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static, https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Loading_and_running, https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/MIME_types/Common_types
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/webassembly/reference/javascript_interface/instantiatestreaming_static/index.md, https://github.com/mdn/content/blob/main/files/en-us/webassembly/guides/loading_and_running/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/http/guides/mime_types/common_types/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## The fastest way to load (verbatim)
- "The **`WebAssembly.instantiateStreaming()`** static method compiles and instantiates a WebAssembly module directly from a streamed underlying source. This function is the most efficient, optimized way to load Wasm code."
- "The quickest, most efficient way to fetch a Wasm module is using the newer `WebAssembly.instantiateStreaming()` method, which can take a `fetch()` call as its first argument, and will handle fetching, compiling, and instantiating the module in one step, accessing the raw byte code as it streams from the server."

```js
WebAssembly.instantiateStreaming(fetch("simple.wasm"), importObject).then(
  (obj) => obj.instance.exports.exported_func(),
);
```

## The MIME type rule (verbatim)
- Exceptions: "If the response has an incorrect MIME type (instead of `application/wasm`), the promise rejects with a `TypeError`."
- Note on the same page: "To work properly, the `.wasm` file needs to be returned with an `application/wasm` MIME type by the server."
- Common MIME types table: `.wasm` → `application/wasm` ("WebAssembly").

## `compileStreaming()`
Same streaming, but it only compiles. It resolves to a `WebAssembly.Module`, which you can cache or `postMessage()` to a worker.

## Fallback when the server's MIME type is wrong
```js
const bytes = await (await fetch(url)).arrayBuffer();
const { instance } = await WebAssembly.instantiate(bytes, imports); // works with any Content-Type
```
This is slower (no streaming compile) but always works. *(Note (ours): the Emscripten glue does exactly this fallback and logs "wasm streaming compile failed".)*

## Netlify (*Note (ours)*)
- Serve any separate `.wasm` file as `Content-Type: application/wasm`. If the host default is not that, set it in `_headers` [verify Netlify's default for `.wasm`]:
  ```
  /vendor/*.wasm
    Content-Type: application/wasm
  ```
- The prebuilt single-file opencv.js has no `.wasm` file, so this matters only for a custom split build or an ONNX runtime.
- Proven in `../examples/02-streaming-and-mime/`: correct MIME → instance; `application/octet-stream` → `TypeError`; the `arrayBuffer()` fallback still works.

# Web Workers, transferables and terminate()

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers, https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects, https://developer.mozilla.org/en-US/docs/Web/API/Worker/Worker, https://developer.mozilla.org/en-US/docs/Web/API/Worker/terminate
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/web/api/web_workers_api/using_web_workers/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/web_workers_api/transferable_objects/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/worker/worker/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/worker/terminate/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Workers (verbatim)
- "Web Workers are a simple means for web content to run scripts in background threads. The worker thread can perform tasks without interfering with the user interface."
- "you can't directly manipulate the DOM from inside a worker"
- "Data is sent between workers and the main thread via a system of messages — both sides send their messages using the `postMessage()` method, and respond to messages via the `onmessage` event handler."
- "If you need to immediately terminate a running worker from the main thread, you can do so by calling the worker's `terminate` method." `terminate()` "does not offer the worker an opportunity to finish its operations; it is stopped at once."
- "When a runtime error occurs in the worker, its `onerror` event handler is called."
- `importScripts()`: "The browser loads each listed script and executes it. … If the script can't be loaded, `NETWORK_ERROR` is thrown."

## Classic vs module workers (Worker() constructor page, verbatim)
- Module workers (`new Worker(url, { type: "module" })`): "Dependencies are imported via static `import` statements", "Fetched asynchronously using CORS", "Executed in strict mode".
- Classic workers: "Dependencies are imported using the `WorkerGlobalScope.importScripts()` method", "Fetched synchronously in `no-cors` mode".
- *Note (ours):* opencv.js is a UMD script that sets a global `cv` when there is no module system. Load it in a **classic** worker with `importScripts('/vendor/opencv-4.12.0.js')`.

## Transferables (verbatim)
- "Following a transfer, the original object is no longer usable; it no longer points to the transferred resource, and any attempt to read or write the object will throw an exception."
- "when an `ArrayBuffer` is transferred between threads, the memory resource that it points to is *literally* moved between contexts in a fast and efficient zero-copy operation."
- Supported objects include `ArrayBuffer`, `ImageBitmap`, `OffscreenCanvas`, `MessagePort` and `ReadableStream`.
```js
worker.postMessage({ buffer }, [buffer]); // second argument = transfer list
// buffer.byteLength === 0 here
```

## Pattern for the app (*Note (ours)*)
1. Page: `createImageBitmap(file)` → `worker.postMessage({ id, type: 'restore', bitmap, params }, [bitmap])`.
2. Worker: draw the bitmap on an `OffscreenCanvas` → `getImageData` → `cv.matFromImageData` → pipeline → copy the output to a new `ImageData`. Then post `{ id, type: 'result', buffer }` with `[buffer]` in the transfer list.
3. Page: put a timeout on every job. On timeout or Cancel, `worker.terminate()` and create a fresh worker (cvReady again).
4. Proven in `../examples/03-worker-transfer-terminate/` in headless Chromium: the transfer detaches the sender's buffer, the page stays responsive during worker work, and `terminate()` stops a busy-looping worker.

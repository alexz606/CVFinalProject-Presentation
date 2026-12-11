# OffscreenCanvas, convertToBlob and object URLs

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas, https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob, https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/web/api/offscreencanvas/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/offscreencanvas/converttoblob/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/url/createobjecturl_static/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- "The `OffscreenCanvas` interface provides a canvas that can be rendered off screen, decoupling the DOM and the Canvas API." "Rendering operations can also be run inside a worker context, allowing you to run some tasks in a separate thread and avoid heavy work on the main thread." "`OffscreenCanvas` is a transferable object."
- convertToBlob: "If the file format is not specified, or if the given format is not supported, then the data will be exported as `image/png`. Browsers are required to support `image/png`; many will support additional formats including `image/jpeg` and `image/webp`."
- createObjectURL: "To release an object URL, call `revokeObjectURL()`." It is "not available in Service Workers due to its potential to create memory leaks."

## The image round trip (*Note (ours)*, proven in `../examples/02-worker-image-roundtrip/`)
```
page: File → createImageBitmap → postMessage({bitmap}, [bitmap])
worker: OffscreenCanvas(w,h).getContext('2d').drawImage(bitmap) → getImageData → (cv.matFromImageData → pipeline → new ImageData)
        → putImageData → canvas.convertToBlob({type:'image/png'}) → postMessage({blob})
page: URL.createObjectURL(blob) → <img src> → onload → keep; URL.revokeObjectURL(old) when replaced
```
- `cv.imshow` needs a real `HTMLCanvasElement`, so in the worker write pixels with `putImageData` on an `OffscreenCanvas` instead.
- Check `blob.type`: if you ask for an unsupported type you silently get PNG.

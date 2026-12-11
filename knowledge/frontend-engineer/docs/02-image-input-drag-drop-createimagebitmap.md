# Image input: file picker, drag and drop, createImageBitmap

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API/File_drag_and_drop, https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/web/api/html_drag_and_drop_api/file_drag_and_drop/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/window/createimagebitmap/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Drag and drop (verbatim)
- "Because we want to allow normal `<input>` file selection as well, it makes sense for the drop zone to be backed by an `<input>` element so that we can simultaneously drag into it and click on it."
- To accept a drop, the `dragover` handler calls `preventDefault()` when `[...e.dataTransfer.items].some((item) => item.kind === "file")`. The `drop` handler calls `preventDefault()` and reads `e.dataTransfer.files`/`items`. Without `preventDefault()` the browser navigates to the file.

## createImageBitmap (verbatim)
- "creates a bitmap from a given source, optionally cropped to contain only a portion of that source. It accepts a variety of different image sources, and returns a `Promise` which resolves to an `ImageBitmap`."
- `imageOrientation`: "`from-image`: Image oriented according to EXIF orientation metadata, if present (default)." `none` ignores the metadata.
- `resizeWidth`/`resizeHeight`, and `resizeQuality`: "One of `pixelated`, `low` (default), `medium`, or `high`."
- Available in workers. `ImageBitmap` is transferable.

## Rules for the upload path (*Note (ours)*, proven in `../examples/01-image-input/`)
1. One `<label>` drop zone wraps a hidden `<input type="file" accept="image/*">`, so click, keyboard and drop all work.
2. Check `file.type.startsWith('image/')` and a size cap (e.g. 50 MB) **before** decoding, and show specific messages.
3. Decode with `createImageBitmap(file)`. The default `imageOrientation: 'from-image'` applies EXIF rotation, so phone photos come out upright. If decoding rejects (HEIC in Chrome, corrupt files), show "This file can't be opened. Try a JPEG or PNG."
4. Downscale huge images on decode: if `max(w,h) > 4096`, call `createImageBitmap(file, { resizeWidth, resizeHeight, resizeQuality: 'high' })`. This keeps the OpenCV heap (1 GiB ceiling) safe.
5. Transfer the bitmap to the worker (`postMessage(msg, [bitmap])`). Never keep a copy on the page.

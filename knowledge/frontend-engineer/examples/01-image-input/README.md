# Example 01: image input (picker, drag-and-drop, validation, safe decode)

**What good looks like** (`../../docs/02-image-input-drag-drop-createimagebitmap.md`)
- One `<label>` drop zone wraps the file `<input>`. Click, keyboard (Tab to it) and drop all work.
- `dragover`/`drop` call `preventDefault()`, so the browser never navigates to the dropped file.
- Validation happens **before** decoding: the file must be an image and under the size cap. Each failure has its own message.
- `createImageBitmap(file)` decodes (EXIF orientation applied by default). A corrupt file gives a friendly message.
- Huge images are decoded **directly** to ≤ 4096 px with `resizeWidth/resizeHeight`, which protects the OpenCV heap.

Files: `public/index.html`, `public/input.js` (`acceptFile`), `image-input.test.mjs` (headless Chromium: PNGs produced by the browser, `setInputFiles`, a synthetic `DataTransfer` drop, a text file, a corrupt JPEG, and a 6000×3000 scan).

---
name: file-image-input
description: "Accept images from file input and drag-and-drop: type checks, EXIF orientation, HEIC limits, very large images, and decoding with createImageBitmap. Use when touching the upload path."
metadata:
  roster-id: F2
  owner: frontend-engineer
  shared-by: [webassembly-expert]
---
# File & image input

- `<input type="file" accept="image/*">` + drag-and-drop on the library/editor (prevent default on dragover/drop).
- Decode with `createImageBitmap(file, {imageOrientation: 'from-image'})` (applies EXIF rotation).
- HEIC: decodes only where the browser supports it (Safari). Elsewhere show "Convert to JPEG/PNG first".
- Reject files that aren't images. Warn above ~40 MP. Downscale for processing (≤ 2000 px), but keep the original Blob for storage.
- Keep the original `File` (a Blob) to store in `images.original`.

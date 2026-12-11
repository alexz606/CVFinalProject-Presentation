---
name: image-transfer-plumbing
description: "Move images between page and worker without copies: createImageBitmap, transferables, OffscreenCanvas, ImageData, convertToBlob, object URLs. Use when converting between File/Blob/bitmap/Mat/PNG."
metadata:
  roster-id: C4
  owner: webassembly-expert
  shared-by: [frontend-engineer, opencv-js-expert]
---
# Image plumbing

- In (page): `const bmp = await createImageBitmap(fileOrVideo); worker.postMessage({type:'restore', id, bmp, params}, [bmp]);`
- In (worker): `const c = new OffscreenCanvas(bmp.width, bmp.height); const ctx = c.getContext('2d', {willReadFrequently:true}); ctx.drawImage(bmp,0,0); bmp.close(); const src = cv.matFromImageData(ctx.getImageData(0,0,c.width,c.height));`
- Out (worker): RGBA Mat → `new ImageData(new Uint8ClampedArray(mat.data), mat.cols, mat.rows)` → `putImageData` → `await c.convertToBlob({type:'image/png'})`. Thumbnail: a 256 px canvas → `image/webp`, quality 0.8.
- After a transfer the original object is unusable (MDN). Don't touch `bmp` on the page after posting it.
- Page display: `img.src = URL.createObjectURL(blob)`, and `URL.revokeObjectURL` when the view closes.
- Store Blobs in IndexedDB, never data-URLs.

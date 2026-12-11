// Validate and decode one image file. Returns { ok, bitmap, downscaled, original } or { ok:false, message }.
export const MAX_BYTES = 50 * 1024 * 1024;
export const MAX_EDGE = 4096;                    // keeps the OpenCV heap far below its 1 GiB ceiling

export async function acceptFile(file, { maxBytes = MAX_BYTES, maxEdge = MAX_EDGE } = {}) {
  if (!file.type.startsWith('image/')) return { ok: false, message: `"${file.name}" isn't an image. Choose a JPEG or PNG.` };
  if (file.size > maxBytes) return { ok: false, message: `This photo is larger than ${Math.round(maxBytes / 1048576)} MB. Choose a smaller file.` };
  let probe;
  try { probe = await createImageBitmap(file); }                     // imageOrientation 'from-image' (EXIF) is the default
  catch { return { ok: false, message: "This file can't be opened. Try a JPEG or PNG." }; }
  const { width: w, height: h } = probe;
  if (Math.max(w, h) <= maxEdge) return { ok: true, bitmap: probe, downscaled: false };
  probe.close();                                                     // free the full-size decode at once
  const s = maxEdge / Math.max(w, h);
  const bitmap = await createImageBitmap(file, { resizeWidth: Math.round(w * s), resizeHeight: Math.round(h * s), resizeQuality: 'high' });
  return { ok: true, bitmap, downscaled: true, original: `${w} × ${h}` };
}

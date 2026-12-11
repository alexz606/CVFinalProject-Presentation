// Make a TensorFlow FSRCNN/ESPCN graph loadable by OpenCV.js 4.12 cv.readNetFromTensorflow.
// The 4.12 TF importer creates DepthToSpace with the TF attr name "block_size", but the layer expects
// "blocksize" ("DepthSpaceLayer: blocksize is required"). This rewrites only that attr key, in protobuf
// wire format, and leaves every weight byte unchanged. Usage: node scripts/patch-tf-depthtospace.mjs in.pb out.pb
// Rename attr "block_size" -> "blocksize" in a TF GraphDef (protobuf wire format), keeping all else.
import fs from 'node:fs';
function readVarint(b, p) { let r = 0n, s = 0n; for (;;) { const x = b[p++]; r |= BigInt(x & 0x7f) << s; s += 7n; if (!(x & 0x80)) return [r, p]; } }
function varint(n) { n = BigInt(n); const o = []; do { let x = Number(n & 0x7fn); n >>= 7n; if (n) x |= 0x80; o.push(x); } while (n); return Buffer.from(o); }
function fields(b) { const out = []; let p = 0; while (p < b.length) { let tag; [tag, p] = readVarint(b, p); const f = Number(tag >> 3n), w = Number(tag & 7n); let v, start = p;
  if (w === 0) { [, p] = readVarint(b, p); v = b.subarray(start, p); } else if (w === 1) { p += 8; v = b.subarray(start, p); } else if (w === 5) { p += 4; v = b.subarray(start, p); }
  else if (w === 2) { let len; [len, p] = readVarint(b, p); v = b.subarray(p, p + Number(len)); p += Number(len); } else throw new Error('wire ' + w);
  out.push({ f, w, v }); } return out; }
function enc(list) { return Buffer.concat(list.flatMap(({ f, w, v }) => [varint((f << 3) | w), ...(w === 2 ? [varint(v.length)] : []), v])); }
export function patch(buf) {
  let n = 0;
  const top = fields(buf).map((fld) => {
    if (fld.f !== 1 || fld.w !== 2) return fld;            // GraphDef.node
    const node = fields(fld.v).map((nf) => {
      if (nf.f !== 5 || nf.w !== 2) return nf;            // NodeDef.attr map entry
      const entry = fields(nf.v).map((e) => (e.f === 1 && e.v.toString() === 'block_size') ? (n++, { ...e, v: Buffer.from('blocksize') }) : e);
      return { ...nf, v: enc(entry) };
    });
    return { ...fld, v: enc(node) };
  });
  return { out: enc(top), renamed: n };
}
if (process.argv[2]) { const { out, renamed } = patch(fs.readFileSync(process.argv[2])); fs.writeFileSync(process.argv[3], out); console.log('renamed', renamed, out.length); }

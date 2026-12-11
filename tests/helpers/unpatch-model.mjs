// Test helper (owner: qa-test-engineer; written by Otto): turn the shipped, patched FSRCNN graph back into the UNPATCHED one.
// OpenCV.js 4.12's TF importer creates DepthToSpace with the attr name "block_size" but the layer wants "blocksize", so the raw graph
// loads but fails in forward(). The shipped graph was patched "block_size" -> "blocksize"; this renames the attr key back, in protobuf wire format, leaving every weight byte unchanged.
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
      const entry = fields(nf.v).map((e) => (e.f === 1 && e.v.toString() === 'blocksize') ? (n++, { ...e, v: Buffer.from('block_size') }) : e);
      return { ...nf, v: enc(entry) };
    });
    return { ...fld, v: enc(node) };
  });
  return { out: enc(top), renamed: n };
}

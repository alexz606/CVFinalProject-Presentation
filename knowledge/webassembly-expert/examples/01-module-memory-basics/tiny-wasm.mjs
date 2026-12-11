// A hand-assembled WebAssembly module (no toolchain needed), equivalent to this WAT:
//   (module
//     (memory (export "mem") 1 4)                 ;; 1 page initial, 4 pages max
//     (func (export "add") (param i32 i32) (result i32) local.get 0 local.get 1 i32.add)
//     (func (export "sum") (param $ptr i32) (param $len i32) (result i32)  ;; sum of bytes
//       (local $acc i32)
//       block loop
//         local.get $len i32.eqz br_if 1
//         local.get $acc local.get $ptr i32.load8_u i32.add local.set $acc
//         local.get $ptr i32.const 1 i32.add local.set $ptr
//         local.get $len i32.const 1 i32.sub local.set $len
//         br 0
//       end end
//       local.get $acc))
const u = (...b) => b;
const section = (id, body) => [id, body.length, ...body];
const str = (s) => [s.length, ...Buffer.from(s)];

const types = section(1, u(2, 0x60, 2, 0x7f, 0x7f, 1, 0x7f, /*same sig reused*/ 0x60, 2, 0x7f, 0x7f, 1, 0x7f));
const funcs = section(3, u(2, 0, 1));
const memory = section(5, u(1, 0x01, 1, 4));                          // limits: has max, min 1, max 4
const exportsSec = section(7, u(3, ...str('mem'), 0x02, 0, ...str('add'), 0x00, 0, ...str('sum'), 0x00, 1));
const addBody = u(0, 0x20, 0, 0x20, 1, 0x6a, 0x0b);
const sumBody = u(
  1, 1, 0x7f,                                       // 1 local of type i32 ($acc = local 2)
  0x02, 0x40, 0x03, 0x40,                           // block, loop
  0x20, 1, 0x45, 0x0d, 1,                           // len == 0 → br_if 1 (exit block)
  0x20, 2, 0x20, 0, 0x2d, 0, 0, 0x6a, 0x21, 2,      // acc += load8_u(ptr)
  0x20, 0, 0x41, 1, 0x6a, 0x21, 0,                  // ptr++
  0x20, 1, 0x41, 1, 0x6b, 0x21, 1,                  // len--
  0x0c, 0,                                          // br 0 (loop)
  0x0b, 0x0b,                                       // end loop, end block
  0x20, 2, 0x0b);                                   // return acc
const code = section(10, u(2, addBody.length, ...addBody, sumBody.length, ...sumBody));

export const wasmBytes = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...types, ...funcs, ...memory, ...exportsSec, ...code]);

# What WebAssembly is, and why it makes OpenCV.js fast

> **Source (official):** https://webassembly.org/ and https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts
> **Read from (the file the page is generated from):** https://github.com/WebAssembly/website/blob/main/index.md and https://github.com/mdn/content/blob/main/files/en-us/webassembly/guides/concepts/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Definition (webassembly.org, verbatim)
"WebAssembly (abbreviated *Wasm*) is a binary instruction format for a stack-based virtual machine. Wasm is designed as a portable compilation target for programming languages, enabling deployment on the web for client and server applications."

"WebAssembly describes a memory-safe, sandboxed execution environment that may even be implemented inside existing JavaScript virtual machines."

## Goals (MDN "WebAssembly Concepts", verbatim)
- "Be fast, efficient, and portable — WebAssembly code can be executed at near-native speed across different platforms by taking advantage of common hardware capabilities."
- "Keep secure — WebAssembly is specified to be run in a safe, sandboxed execution environment. Like other web code, it will enforce the browser's same-origin and permissions policies."
- "WebAssembly is a low-level assembly-like language with a compact binary format that runs with near-native performance and provides languages with low-level memory models such as C++ and Rust with a compilation target so that they can run on the web."

## The four concepts (MDN)
| Concept | Meaning for us |
|---|---|
| **Module** | Compiled, stateless Wasm code. Can be cached and shared with workers via `postMessage()`. |
| **Memory** | A resizable `ArrayBuffer` of raw bytes (linear memory). OpenCV's heap lives here. |
| **Table** | A resizable typed array of references (e.g. function pointers). |
| **Instance** | A Module plus all the state it uses at run time (memory, table, imports). |

## What this means for the Old Photo Restorer (*Note (ours)*)
- opencv.js is OpenCV's C++ compiled by Emscripten to Wasm, with a JS "glue" layer (Embind) on top. Filters run as Wasm code over pixels stored in linear memory: that is the speed.
- A `cv.Mat` is a C++ object inside that linear memory. The JS garbage collector cannot see it, so **every Mat needs `delete()`** (see `knowledge/opencv-js-expert/docs/02-cv-mat-and-delete.md`).
- Wasm is fast, but it still runs on the thread that calls it. A 12-MP inpaint on the main thread freezes the page, so all `cv.*` work runs in a Web Worker (`05-web-workers-and-transferables.md`).

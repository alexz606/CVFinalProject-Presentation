# Memory problems: what to measure and where

> **Source (official):** https://developer.chrome.com/docs/devtools/memory-problems
> **Read from (the file the page is generated from):** https://github.com/GoogleChrome/developer.chrome.com/blob/main/site/en/docs/devtools/memory-problems/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- "Find out how much memory your page is currently using with the Chrome Task Manager." "Identify detached DOM trees (a common cause of memory leaks) with Heap Snapshots." "Find out when new memory is being allocated in your JS heap with Allocation Timeline recordings."
- "A memory leak is easy to define. If a site is progressively using more and more memory, then you've got a leak."
- Task Manager: "Press Shift+Esc or go to the Chrome main menu and select **More tools** > **Task manager**." "Right-click on the table header of the Task Manager and enable **JavaScript memory**."
- "The **Memory** column represents native memory." "The **JavaScript Memory** column represents the JS heap. … The value you're interested in is the live number (the number in parentheses)."
- Performance panel: "Enable the **Memory** checkbox." "It's a good practice to start and end your recording with a forced garbage collection."

## The Wasm caveat (*Note (ours)*)
- The OpenCV heap is **one big `ArrayBuffer`** (128 MiB → up to 1 GiB). It never shrinks, so Task Manager/heap snapshots show it as one flat block and **cannot reveal a Mat leak**.
- Detect Mat leaks in tests instead, where they are deterministic: count live Mats (wrap the constructors or use `track()`), and assert `cv.HEAPU8.length` (4.12) stays flat over 100+ runs. See `../examples/01-pipeline-unit-and-quality/`.
- In the browser, a leak shows up as heap **growth** steps over repeated restores. Watch the worker's memory in Task Manager (the worker is listed as its own row [verify label]).

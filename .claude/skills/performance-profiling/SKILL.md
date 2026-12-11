---
name: performance-profiling
description: "Profile speed and memory in Chrome: Performance panel long tasks, Memory panel snapshots, Chrome Task Manager (Shift+Esc) with JavaScript memory, and per-stage pipeline timings. Use when something is slow, janky or leaking."
metadata:
  roster-id: C7
  owner: webassembly-expert
  shared-by: [qa-test-engineer, frontend-engineer]
---
# Performance profiling

- Per-stage timings: `performance.now()` around each pipeline step, returned in `stats` and shown in a debug panel.
- Main-thread jank: DevTools **Performance** → record a restore. Long tasks on Main mean CV work leaked to the main thread.
- Memory: Chrome **Task Manager** (Shift+Esc) → enable "JavaScript memory". Watch the dedicated worker row across 20 restores.
- JS leaks (object URLs, Blobs, detached `<img>`): **Memory** panel heap snapshots / allocation timeline.
- Targets (document in `docs/plan.md`): UI interactive before the engine loads; a 2000 px restore under ~5 s on a mid-range laptop.

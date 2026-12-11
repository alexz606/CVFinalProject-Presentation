# Example 01: plan parallel batches

**What good looks like** (`../../docs/01-parallel-and-chained-subagents.md`, `../../docs/02-task-sizing-and-context.md`)
- Contracts come first, all in one batch: five owners, one message.
- A task runs as soon as its dependencies are done, together with every other ready task.
- Two tasks that write the same file (`public/js/app.js`) never share a batch, because "Two teammates editing the same file leads to overwrites."
- A batch holds at most 20 tasks. Unknown owners, missing dependencies and cycles are rejected before anything launches.

Files: `plan-batches.mjs`, `build-phase.json` (an illustrative Build-phase plan using the real agent names), `plan-batches.test.mjs` (3 tests).

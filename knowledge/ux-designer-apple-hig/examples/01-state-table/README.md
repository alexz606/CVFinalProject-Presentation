# Example 01: a complete state table for the Editor screen

**What good looks like** (`../../docs/03-feedback-errors-state-tables.md`)
- Every state has a **trigger**, what the user **sees**, the **actions** available, and its **exits**.
- Waiting states have Cancel (HIG progress: "let people halt processing"). Error states have a recovery action with a verb title (never "OK"). There is no vague "Loading".
- No dead ends; every state is reachable. QA turns each row into a test.

Files: `editor-states.json` (17 states: empty → camera → decode → engine → processing/stalled → result → saving → saved/storage-full), `validate-states.mjs`, `state-table.test.mjs`.

The test proves that the table is complete, and that the validator catches a missing Cancel, an error with no recovery, an "OK" button, a dead end and an unreachable state.

# Example 02: a retrospective that can be checked

**What good looks like** (`../../docs/04-retrospectives.md`)
- One table row per finding: Signal, Cause, Fix, Owner, Proof.
- The owner is a real agent. The proof is a file or example on disk that shows the fix working, so "we fixed it" can be verified.
- `retro-knowledge-build.md` holds the real findings from building these knowledge folders, and `check-retro.mjs` proves each one has an owner and evidence.

Files: `retro-knowledge-build.md`, `check-retro.mjs`, `check-retro.test.mjs` (2 tests).

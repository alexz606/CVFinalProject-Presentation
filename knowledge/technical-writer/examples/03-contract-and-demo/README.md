# Example 03: a testable contract and a timed demo script

**What good looks like** (`../../docs/03-docs-set.md`)
- **Contract** (`worker-protocol.md`): owner and consumers named; rules as short bullets; every message in a table (type, field, type, required, meaning); one JSON example per message.
- **Demo script** (`demo-script.md`): a timed table (say / do / if it goes wrong). Every live step has a fallback, and the numbers quoted are the ones the test suite measured.

`contract-and-demo.test.mjs` proves: both files pass the docs linter; every JSON example has **exactly** the fields its table lists; the demo's time slots are contiguous and total 8:00; every live step (Restore, camera, reload) has a fallback; the PSNR numbers match the QA test, and the opencv.js size matches the real file.

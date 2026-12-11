---
name: usability-review
description: "Run heuristic reviews and quick usability tests of the built app (tasks, success rate, time, confusion points) and turn findings into prioritised fixes. Use at the end of Build and before Deploy."
metadata:
  roster-id: E7
  owner: ux-designer-apple-hig
  shared-by: [qa-test-engineer]
---
# Usability review

- Heuristics: Nielsen's 10 + the HIG checks (`apple-hig` skill). Rate severity 0–4.
- Core tasks to test: restore an uploaded photo; take a camera shot and crop it; find yesterday's scan after a refresh; free up storage; cancel a long job.
- Record per task: success, time, errors, quotes. Five sessions catch most issues.
- Output `docs/design/usability-report.md`: findings → severity → owner agent → proposed fix.

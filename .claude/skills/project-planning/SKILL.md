---
name: project-planning
description: "Break the Old Photo Restorer work into milestones, tasks and acceptance criteria, order them by dependency, and decide which tasks can run in parallel. Use when planning a phase, a feature, or a fix that touches more than one expert."
metadata:
  roster-id: A1
  owner: orchestrator
  shared-by: [meta-agent]
---
# Project planning

Phases: **Design → Build → Test → Deploy** (gates in `docs/expert-roster.md` §5).

For every task write:
- **Owner agent** (one) and **reviewers** (from the skill's "shared by" list).
- **Inputs** (files, contracts) and **output** (files changed, contract updated).
- **Acceptance criteria** that someone can check: a command, a test, a screenshot, a `curl -I`.
- **Depends on**: tasks that must finish first.

Parallelism rules:
- Tasks with no shared files and no unmet dependency → same batch, run in parallel.
- Anything that changes a frozen contract (`docs/contracts/*`) → its own step, then fan out.
- Freeze these contracts before Build: worker message protocol, storage-module API, design tokens.

Keep the plan in `docs/plan.md` (milestone → tasks table). Update status after every batch.

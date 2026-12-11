# Running subagents in parallel and in sequence

> **Source (official):** https://code.claude.com/docs/en/sub-agents
> **Read from:** https://code.claude.com/docs/en/sub-agents.md (the Markdown version code.claude.com serves)
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each proved by `../examples/`.

## Verbatim
- Parallel: "For independent investigations, spawn multiple subagents to work simultaneously". Warning: "Running many subagents that each return detailed results can consume significant context, and each subagent spends tokens of its own while it runs."
- Sequence: "For multi-step workflows, ask Claude to use subagents in sequence. Each subagent completes its task and returns results to Claude, which then passes relevant context to the next subagent."
- Depth: "By default, a subagent can spawn subagents of its own, up to three layers below the main conversation."
- Concurrency: "By default, at least 20 subagents can run at once in a session. At the limit, spawning another with the Agent tool fails with `Concurrent subagent limit reached`, and the error tells Claude not to retry."
- Isolation: "Each subagent runs in its own context window with a custom system prompt, specific tool access, and your permission rules."
- Models: "When more than one source sets a model, Claude Code uses the first in this order: 1. The per-invocation `model` parameter, which Claude can pass when it starts the subagent. … 2. The `model` field in the subagent's definition"
- Allowlist: "The `Agent(agent_type)` allowlist syntax applies only to an agent running as the main thread with `claude --agent`."

## How the orchestrator applies this (*Note (ours)*)
1. Write tasks with one owner, a list of files it owns, and dependencies.
2. Sort them into **batches**: a batch holds every task whose dependencies are done. Launch the whole batch **in one message** (several Agent calls). Cap a batch at 20.
3. No two tasks in a batch may own the same file (see `02-task-sizing-and-context.md`).
4. Wait for the batch. Read each HANDOFF; start the next batch.
5. Don't pass a `model` when starting an expert: its `model:` field (see `docs/agent-brains.md`) was chosen for its job.
6. Ask experts for **short** summaries (the HANDOFF block), not full logs, to protect the lead's context.

`../examples/01-batch-planner/` implements steps 1–3 and checks them on the real Build-phase plan.

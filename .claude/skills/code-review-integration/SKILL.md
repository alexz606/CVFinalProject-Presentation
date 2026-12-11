---
name: code-review-integration
description: "Review diffs from other agents and integrate them: check contracts, Mat deletion, IndexedDB handling, privacy rules and tests before merging. Use when an expert hands back changed files."
metadata:
  roster-id: A3
  owner: orchestrator
  shared-by: [meta-agent, qa-test-engineer, privacy-security-reviewer]
---
# Code review & integration

Checklist for every hand-back:
1. **Contract**: does it match `docs/contracts/*` (worker protocol, storage API, tokens)? If it changed one, did every consumer get updated?
2. **OpenCV**: every `new cv.*` / returned Mat is deleted in `finally`; no `cv.*` on the main thread; no bare `await cv`.
3. **IndexedDB**: writes in one transaction resolved on `complete`; `onversionchange`/`onblocked` handled.
4. **Privacy**: no network request with image data; no third-party URLs; no secrets.
5. **Tests**: new behaviour has a unit or e2e test; the existing suite passes.
6. **Static-site rule**: no server code, Netlify Functions, or API keys.

Merge only when all six pass. Otherwise send the file and line plus the reason back to the owner.

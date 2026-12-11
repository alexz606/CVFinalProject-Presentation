---
name: failure-mode-testing
description: "Deliberately break the app to prove it recovers: stuck worker/timeouts, heap exhaustion, opencv.js 404, blocked DB upgrade across two tabs, VersionError, QuotaExceededError, stale cache. Use before every release."
metadata:
  roster-id: G3
  owner: qa-test-engineer
  shared-by: [webassembly-expert, indexeddb-expert]
---
# Failure-mode tests

| Failure | How to cause it | Expected |
|---|---|---|
| Stuck worker | test hook: a worker op that loops | timeout → restart → error toast → next job works |
| Heap exhaustion | leak Mats via a test hook | numeric error decoded; restart restores service |
| Engine 404 | route `/vendor/*` to 404 | "engine failed" + Retry within 30 s |
| Blocked upgrade | two pages; the second opens with version+1 | the first closes (`onversionchange`); the second upgrades; banner shown if blocked |
| VersionError | open with a lower version | "Please reload" message |
| Quota | CDP `Storage.overrideQuotaForOrigin` or DevTools simulated quota | "Storage full" UI; result not lost |
| Stale app | old SW / cached JS | update banner; reload fixes it |

# Failure-mode testing checklist

> **Sources:** the failure behaviours below are each quoted, with links, in the owning agents' knowledge: `knowledge/indexeddb-expert/docs/05-multi-tab-onblocked-versionchange.md`, `knowledge/webassembly-expert/docs/05-web-workers-and-transferables.md`, `knowledge/indexeddb-expert/docs/06-storage-quotas-persistence.md`, `knowledge/opencv-js-expert/docs/01-loading-opencv-js.md`.
> **Retrieved:** 2026-12-11.

| Failure | How to cause it in a test | Expected app behaviour | Proven in |
|---|---|---|---|
| opencv.js fails to load (404 / offline) | `page.route('**/vendor/opencv*.js', r => r.abort())` | "The restoration engine couldn't start." + Try again; no hang | `../examples/03-engine-load-failure/` |
| Worker stuck forever | worker job that loops | timeout → terminate → new worker; Cancel works | `knowledge/webassembly-expert/examples/03-worker-transfer-terminate/` |
| Blocked DB upgrade (two tabs) | 2 pages, old one without `onversionchange` | `onblocked` banner, no silent hang | `knowledge/indexeddb-expert/examples/03-blocked-upgrade-two-tabs/` |
| VersionError | open with a lower version | "Reload" message | `knowledge/indexeddb-expert/examples/01-schema-migration-and-blobs/` |
| Atomic save fails half-way | duplicate key in the images store | nothing saved, error shown | `knowledge/indexeddb-expert/examples/02-atomic-save-and-rollback/` |
| QuotaExceededError | Chrome DevTools → Application → Storage → *Simulate custom storage quota* [verify label]; or a stubbed `put` | "Storage full" sheet | manual + unit stub |
| Out of Wasm memory | 2 × 12-MP images at ×4 enlarge | error state "photo may be too large", worker restarted | manual/perf |
| Reload during save | `page.reload()` right after Save | either fully saved or not at all | e2e |
| Camera denied / missing / busy | reject `getUserMedia` with that `DOMException` | specific message + Upload | `knowledge/ux-designer-apple-hig/examples/03-camera-permission-flow/` |

# Service workers (optional offline mode)

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers, https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/web/api/service_worker_api/using_service_workers/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/http/reference/headers/cache-control/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- "Service workers are restricted to running across HTTPS for security reasons."
- Lifecycle: the worker is fetched and registered, then `install` fires (precache a versioned cache), then `activate` (delete old caches), and then it controls pages *after the next navigation*, unless you call `clients.claim()`.

## Decision (*Note (ours)*)
- Offline is **optional** for this project. Without a service worker the app still works after the first load, through the HTTP cache (`immutable` vendor files).
- If added: precache `index.html`, `/js/*`, `/css/*` and `/vendor/opencv-<ver>.js` into a cache named after the app version. Delete other caches on `activate`. Show "Update available, reload" when a new worker is waiting. Never cache-first `index.html` without that prompt: it is the classic "stale app forever" trap.

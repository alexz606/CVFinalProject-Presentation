---
name: offline-service-worker
description: "Optional offline support with a service worker and the Cache API: precache the app shell and versioned opencv.js, clean up old caches, and avoid stale-app traps. Use only when offline mode is in scope."
metadata:
  roster-id: F5
  owner: frontend-engineer
  shared-by: [netlify-deploy-engineer, indexeddb-expert]
---
# Offline (service worker)

- `sw.js` precaches `index.html`, css, js and `/vendor/opencv-<ver>.js` into `cache-v<N>` on install. On activate, delete other caches.
- Strategy: cache-first for `/vendor/*`; network-first with a cache fallback for HTML/JS.
- Bump `N` on every deploy that changes the app shell. Show "Update available → Reload" when a new SW is waiting.
- The library is already in IndexedDB, so the app works fully offline after the first visit.
- Debug: DevTools → Application → Service workers (Unregister, Update on reload). A stale SW is a top cause of "the site won't update".

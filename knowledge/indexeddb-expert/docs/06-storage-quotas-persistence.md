# Storage quotas, persistence and eviction

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria, https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/estimate, https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/web/api/storage_api/storage_quotas_and_eviction_criteria/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/storagemanager/estimate/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/storagemanager/persist/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- "The quotas and eviction criteria described in this article apply to an entire origin." (Deploy previews on other Netlify URLs are other origins, with separate libraries.)
- "Best-effort: this is the way that data is stored by default. Best-effort data persists as long as the origin is below its quota, the device has enough storage space, and the user doesn't choose to delete the data via their browser's settings."
- "Persistent: an origin can opt-in to store its data in a persistent way. Data stored this way is only evicted, or deleted, if the user chooses to."
- "Safari and most Chromium-based browsers, such as Chrome or Edge, automatically approve or deny the request based on the user's history of interaction with the site and do not show any prompts to the user." "In Firefox, when a site chooses to use persistent storage, the user is notified with a UI popup."
- "in private browsing mode … browsers may apply different quotas, and stored data is usually deleted when the private browsing mode ends."
- "Once this limit is reached, browsers throw a `QuotaExceededError` exception which should be handled by using a `try...catch` block." *(Note (ours): in IndexedDB it arrives as the transaction's `error` with name `QuotaExceededError` and an `abort` event.)*

## Limits per browser (verbatim)
- Chromium: "an origin can store up to 60% of the total disk size in both persistent and best-effort modes." "Chrome currently uses at most 80% of the total disk size."
- Firefox best-effort: the smaller of "10% of the total disk size" and the 10 GiB group limit. Persistent: "up to 50% of the total disk size, capped at 8 TiB".
- Safari (macOS 14 / iOS 17+): "For WebKit-based browser apps, each origin can store up to around 60% of total disk." "If the user has saved the site as a web app on the Home Screen or the Dock, it uses the same origin quota as the browser app."

## Eviction (verbatim)
- "Browsers use a Least Recently Used (LRU) policy." "This eviction mechanism only applies to origins that are not persistent."
- "Safari proactively evicts data when cross-site tracking prevention is turned on. If an origin has no user interaction, such as click or tap, in the last seven days of browser use, its data created from script will be deleted."
- "When an origin's data is evicted by the browser, all of its data, not parts of it, is deleted at the same time."

## API
- `navigator.storage.estimate()` → `{ usage, quota }`. These are estimates, so show them as "about".
- `navigator.storage.persist()`: "This method is not available in Web Workers, though the `StorageManager` interface is." Call it from the page, after the user saves their first scan.

## For the app (*Note (ours)*)
Show the usage in Settings, request `persist()` after the first save, catch `QuotaExceededError` → a "Storage full: delete old scans or export" sheet, and offer **Export library** (because Safari may evict after 7 days without interaction).

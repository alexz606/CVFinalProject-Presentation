---
name: privacy-by-design
description: "Guarantee photos and data never leave the device: no uploads, analytics, third-party requests or secrets; clear user data controls and a privacy note. Use when reviewing any change that touches network, storage or camera."
metadata:
  roster-id: H5
  owner: privacy-security-reviewer
  shared-by: [orchestrator, indexeddb-expert, technical-writer]
---
# Privacy by design

- Hard rules: no `fetch`/XHR/beacon carrying image or library data; no analytics or third-party scripts/fonts; no API keys or tokens anywhere in the repo.
- Review: `grep -rnE "fetch\(|XMLHttpRequest|sendBeacon|https?://" public/` and confirm only same-origin asset loads.
- User controls: delete a scan, delete all, export all, storage usage display.
- Privacy note (Help page): "Your photos are processed and stored only in this browser. Clearing site data deletes them."
- Camera only on user action. Stop tracks immediately after capture.

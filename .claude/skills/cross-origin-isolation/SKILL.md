---
name: cross-origin-isolation
description: "Cross-origin isolation (COOP/COEP) for SharedArrayBuffer and threaded Wasm: headers, runtime check, fallbacks and side effects. Use only if a threaded opencv.js build is adopted."
metadata:
  roster-id: C6
  owner: webassembly-expert
  shared-by: [netlify-deploy-engineer, privacy-security-reviewer]
---
# Cross-origin isolation

- Needed only for `--threads` builds (SharedArrayBuffer). The default build needs **none** of this.
- Headers (Netlify `_headers`, `/*`): `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`.
- Runtime: `self.crossOriginIsolated === true` → load the threaded build; otherwise the single-threaded one.
- Side effects: cross-origin resources without CORS/CORP are blocked, and cross-origin popups lose opener access. Keep every asset same-origin.

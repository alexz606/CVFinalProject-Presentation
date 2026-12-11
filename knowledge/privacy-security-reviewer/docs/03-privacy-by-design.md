# Privacy by design: photos never leave the device

> **Sources:** the enforcement mechanisms are quoted in 01 (CSP `connect-src`) and 02 (Permissions-Policy). The product rules come from the project decision in `CLAUDE.md` / `docs/expert-roster.md`.
> **Retrieved:** 2026-12-11.

## The guarantees, and how each one is enforced and verified
| Guarantee | Enforced by | Verified by |
|---|---|---|
| No upload of photos or metadata | CSP `connect-src 'self'` on page **and** worker; no server code at all | `../examples/01-csp-page-and-worker/` (cross-origin `fetch` blocked) + `../examples/02-egress-audit/` (runtime request log: every request same-origin) |
| No third-party scripts, fonts, analytics or CDNs | CSP `script-src 'self'`, `style-src 'self'`, `default-src 'self'`; opencv.js self-hosted under `/vendor/` | `../examples/02-egress-audit/` static scan |
| No secrets or API keys | there are none to use; CI references no `secrets.*` | static scan + `knowledge/netlify-deploy-engineer/examples/02-ci-workflow-check/` |
| Camera only when asked, only on our origin, released after use | Permissions-Policy `camera=(self)`; UX flow; `track.stop()` | `knowledge/ux-designer-apple-hig/examples/03-camera-permission-flow/` |
| User controls their data | Delete scan, Delete all, Export library; the Help page explains Clear site data | e2e (`knowledge/qa-test-engineer/examples/02-e2e-library-persists/`) |

## Review checklist for any change (*Note (ours)*)
- Does it add a URL that isn't relative or same-origin? → reject, or self-host it.
- Does it add `fetch`/`XMLHttpRequest`/`WebSocket`/`sendBeacon`/`<img src="http…">` to another origin? → reject.
- Does it log image data or file names anywhere other than the console in dev? → reject.
- Does it widen a CSP or Permissions-Policy directive? → needs a written reason in the PR plus a test.

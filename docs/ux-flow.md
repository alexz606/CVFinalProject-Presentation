# UX flow and states (Restore screen)

One screen, top to bottom: engine status, photo area, settings, result, library. The states follow Apple HIG feedback rules: say what is happening, offer Cancel for long work, never block the page, and give every state a way out. `body[data-engine]` and `body[data-view]` hold the state; `public/js/main.js` implements it and `tests/e2e/app.test.mjs` exercises it.

## Decisions
| Decision | Reason |
|---|---|
| **No Gentle / Standard / Heavy presets in v1.** Deliberate deferral. | Keeps v1 small: presets need their own parameter table, copy, tests and a "which one am I on?" state. Four plain controls are already few enough to scan. Revisit after real usability sessions. |
| Four individual controls: Remove scratches and dust, Noise reduction, Sharpness (Soft / Medium / Strong), Enlarge 2×. | Plain words, no jargon, each maps to one row of `docs/contracts/pipeline-params.md`. |
| Technical engine details (OpenCV version, model, size) sit behind a "Details" disclosure. | Progressive disclosure: the primary text stays plain; details are one click away. |
| The before/after viewer is the slider. | One control, no separate widget to find. |

## Conventions
- **Live region**: `role=status` (polite) for progress and results; `role=alert` for errors and banners. "-" means nothing is announced.
- **Focus**: moves only where listed. A state change must never leave focus on a hidden or disabled element.
- **Way out**: every row names one. Esc closes dialogs.

## Engine states (`data-engine`)
| State | Trigger | User sees | Live-region text | Focus | Way out |
|---|---|---|---|---|---|
| `loading` | page opened | pulsing dot, "Preparing the photo engine… (about 11 MB the first time, then cached)"; Restore usable and waits | "Preparing the photo engine" | unchanged | Cancel (works during loading; stops the load, then `restarting` rules apply) or wait |
| `ready` | worker posted `ready` | green dot, "Ready". Under **Details**: "OpenCV 4.12.0, FSRCNN super resolution loaded" (or Lanczos if the model failed) | "Ready" | unchanged | none needed |
| `error` | load error or 60 s timeout | red dot, "The photo engine couldn't start. Check your connection, then try again." | same text (alert) | Try again | Try again |
| `restarting` | Cancel or job timeout replaced the worker | same as `loading` | "Preparing the photo engine" | Restore (after Cancel) | Cancel or wait |

## View states (`data-view`)
| State | Trigger | User sees | Live-region text | Focus | Way out |
|---|---|---|---|---|---|
| `empty` | first run, or "Choose another photo" | drop zone "Drop an old photo here", privacy line | - | Choose photo | Choose photo, Take photo, sample |
| `camera` | Take photo | live preview, Capture, Cancel | - | Capture | Cancel (stops the camera) |
| `camera-denied` | permission refused | The preview and Capture are hidden. Only the error "Camera access is off. Allow it in your browser's site settings, or choose a photo instead.", **Cancel** and **Choose photo** remain | same (alert) | Choose photo | Choose photo or Cancel |
| `camera-none` | no camera found or in use | "No camera found, or another app is using it. Choose a photo instead." | same (alert) | Choose photo | Choose photo |
| `ready` | photo decoded | photo, four controls, one prominent Restore | "Photo added" | Restore | Choose another photo |
| `working` | Restore pressed | stage name with percentage ("Removing scratches… 40%"); during Enlarge also per-tile progress ("Enlarging… tile 3 of 12, 65%"); controls disabled; page stays usable | stage, percentage and tile text, announced once per stage, not per tile (tile text is visual only). A terminal message (Stopped, Restored, any error) clears queued stage messages and is announced promptly | **Cancel** (set when work starts) | Cancel |
| `cancelled` | Cancel pressed | "Stopped. Your original photo is untouched." Controls back; engine may show `restarting` | "Stopped" | **Restore** | Restore again, choose another |
| `done` | worker result | before/after viewer, damage check, enlargement method named honestly, size, time; toast "Saved to Library" with a **View** link; **Download** primary | "Restored. Drag the photo to compare." | **Download** | Download, compare, Restore again, View |
| `error` (inline) | decode failure, worker error, timeout | plain cause and next step, e.g. "This file isn't a photo we can open. Try a JPEG or PNG." | same (alert) | **Restore** (or Choose photo if the file is unreadable) | Restore again, choose another |

## Compare viewer (`done`)
The viewer is itself `role=slider`, with no separate handle control.

| Input | Result |
|---|---|
| Drag (pointer, touch) | moves the divider |
| Left / Right arrow | moves 5% |
| PageUp / PageDown | moves 25% |
| Home / End | Home: handle at the left, 100% restored. End: handle at the right, 0% restored (original). Matches `aria-valuetext`. |

`aria-valuemin=0`, `aria-valuemax=100`, `aria-valuetext` "N% restored". Alt text: "Original" and "Restored photo: <name>".

## Toast
"Saved to Library" with a **View** link (opens the library entry). No dismiss button, no focus trap. It must not cover any editing control (on a phone at the top of the page it may briefly sit over the toolbar; it passes clicks through except on its View link). It fades itself out, but auto-dismiss pauses while it is hovered or holds focus. The toast is not a live region: the page's single status region (`#live`) announces "Restored. Drag the photo to compare." and then "Saved to Library", in that order, so nothing is announced twice. With reduced motion it simply appears and disappears.

## Library and data states
| State | Trigger | User sees | Live-region text | Focus | Way out |
|---|---|---|---|---|---|
| empty library | no saved scans | "Restored photos are saved here automatically, and stay after you refresh the page." plus Choose photo | - | unchanged | Choose photo, Take photo |
| delete confirm | Delete on a tile | dialog "Delete this photo? This can't be undone." Delete (destructive) and Cancel (default) | dialog title | Cancel | Cancel or Esc: dialog closes, focus back on that tile's Delete |
| deleted | Delete confirmed | tile removed | "Photo deleted" | **next tile** (previous tile if last; Choose photo if library is now empty) | none needed |
| blocked upgrade | another tab holds the old version | banner "Close the other tabs of Old Photo Restorer to finish updating the library." | same (alert) | unchanged | close other tabs; banner clears itself |
| DB gone | another tab reset or upgraded the data (versionchange), or the browser closed the connection (close: site data cleared, disk error) | banner "The library changed in another tab. Reload this tab." for versionchange, or "The browser closed the photo library (for example, site data was cleared). Reload this tab." for close, with **Reload**; every later storage action (save, delete, open, reset) shows "The Library is no longer available in this tab. Reload this tab to keep using it." until reloaded | same (alert) | unchanged: moving focus to an unsolicited banner is disruptive. The banner text and **Reload** are in the tab order | Reload |
| Reset app data | Reset pressed | dialog (destructive button), then deletes the database and reloads | dialog title | Cancel | Cancel or Esc |
| reset blocked | another tab holds the database | "Close the other tabs of Old Photo Restorer to finish resetting." with **Cancel reset** | same (alert) | Cancel reset | Cancel reset (drops the pending request), or close the other tabs |
| storage full | quota error on save | "Not enough storage to save. Download this photo now, or delete some photos from the Library." The restored photo stays in memory | same (alert) | Download | Download, or delete from the Library and save again |

## Accessibility
One `h1`, skip link, 44 px hit targets for buttons (inline nav and footer links are exempt under the WCAG 2.5.8 inline exception; buttons are not), visible focus rings, every control labelled, native `dialog` for confirmations. Reduced motion removes slide and fade animation; reduced transparency makes glass surfaces opaque. Progress text carries the percentage, so it is never conveyed by the bar alone.

## Changelog
- 2026-12-12 (Wren): Home/End slider keys corrected; per-stage announcements with terminal messages first; DB-gone banner keeps focus; camera-denied hides preview and Capture; toast pauses on hover/focus; 44 px rule scoped to buttons.
- 2026-12-12 (orchestrator, from QA): DB-gone wording split: versionchange blames another tab; an unexpected close and the follow-up guard text do not.

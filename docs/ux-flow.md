# UX flow and states (Restore screen)

One screen, top to bottom: engine status, photo area, settings, result, library. The states follow Apple HIG feedback rules: always say what is happening, offer Cancel for long work, and never block the page. `body[data-engine]` and `body[data-view]` hold the state; `public/js/main.js` implements it and `tests/e2e/app.test.mjs` exercises it.

## Engine states (`data-engine`)
| State | Trigger | User sees | Actions |
|---|---|---|---|
| `loading` | page opened | pulsing dot, "Loading OpenCV… (about 11 MB the first time, then cached)"; Restore still usable and waits | none |
| `ready` | worker posted `ready` | green dot, "Ready · OpenCV 4.12.0 · FSRCNN super resolution loaded" (or says Lanczos if the model failed) | none |
| `error` | load error or 60 s timeout | red dot, "The restoration engine couldn't start… Check your connection, then try again." | Try again |
| `restarting` | Cancel or job timeout replaced the worker | same as loading | none |

## View states (`data-view`)
| State | Trigger | User sees | Actions |
|---|---|---|---|
| `empty` | first run, or "Choose another photo" | drop zone: "Drop an old photo here", privacy line | Choose photo, Take photo, try a sample |
| `camera` | Take photo | live preview; permission errors shown inline | Capture, Cancel |
| `ready` | photo decoded | photo, settings, prominent Restore | Restore, change settings, choose another |
| `working` | Restore pressed | progress bar with the stage name ("Removing scratches…"), settings disabled, page stays usable | Cancel |
| `done` | worker result | before/after compare slider, damage check, enlargement method named honestly, size, time; auto-saved toast "Saved to Library" | Download, compare, Restore again |
| error (inline) | decode failure, worker error, save failure | red message saying what happened and what to do next | retry |

## Library and data states
| State | User sees |
|---|---|
| empty library | "Restored photos are saved here automatically, and stay after you refresh the page." |
| blocked upgrade | banner: "Close the other tabs of Old Photo Restorer to finish updating the library." |
| updated in another tab | banner: "The library was updated or reset in another tab. Reload this tab…" + Reload |
| Reset app data | confirmation dialog (destructive button), then deletes the database and reloads; if blocked: "Close the other tabs… to finish resetting." |
| quota full | "Not enough storage to save this photo. Delete some photos from the Library, then try again." |

Accessibility: one `h1`, skip link, `role=status` live regions for engine and progress, `role=alert` for errors and banners, 44 px hit targets, visible focus rings, reduced-motion and reduced-transparency fallbacks, every control labelled.

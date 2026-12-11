# Final presentation: live demo script (8 minutes)

The demo shows one photo going from damaged to restored, then proves the three claims: it runs in the browser, it's fast because of WebAssembly in a worker, and the library survives a reload.

## Before the talk

- Open the production site in Chrome on the presenter laptop. Load it once, so the engine (about 11 MB) is cached.
- Have `grandma-1952-scratched.jpg` on the desktop, and a printed photo for the camera step.
- Fallback for everything: a 60-second screen recording of the full flow, ready in another tab.

## Script

| Time | Say | Do | If it goes wrong |
|---|---|---|---|
| 0:00–1:00 | The problem: family photos fade, scratch and crack. Repairing them by hand takes hours. | Show the scratched photo full screen. | n/a |
| 1:00–2:30 | It all runs here, in the browser. Nothing is uploaded. | Drag the photo in, press **Restore**, read the stage names aloud. | Engine slow: talk through the architecture slide while it finishes. |
| 2:30–3:30 | Before and after. | Drag the compare slider; zoom into a scratch. | n/a |
| 3:30–4:30 | Save it, then reload: the library is still here (IndexedDB). | **Save**, reload, open the library. | Library empty: show the recording at 0:40. |
| 4:30–5:30 | Take a photo of a print with the camera. | **Take photo** → **Continue** → **Capture** → **Restore**. | Camera blocked: use **Upload photo** with the backup file. |
| 5:30–6:30 | Why it doesn't freeze: OpenCV compiled to WebAssembly, in a Web Worker. | Scroll the page while a restore runs. | Page janky: show the Performance-panel recording from rehearsal (no long tasks on the main thread). |
| 6:30–7:30 | Results: quality numbers from our test suite. | Show the PSNR table: 18.3 → 47.6 dB overall, 4.1 → 35.5 dB on scratches. | n/a |
| 7:30–8:00 | Limits and next steps. | Last slide. | n/a |

## Numbers to quote

- opencv.js: 10,872,779 bytes, loaded once and cached as an immutable, version-named file.
- Quality on the synthetic scratch test: PSNR 18.29 → 47.63 dB overall, 4.14 → 35.52 dB inside the scratches (`knowledge/qa-test-engineer/examples/01-pipeline-unit-and-quality/`).

# Webcam capture with getUserMedia

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia, https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/stop, https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/web/api/mediadevices/getusermedia/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/api/mediastreamtrack/stop/index.md, https://github.com/mdn/content/blob/main/files/en-us/web/security/defenses/secure_contexts/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- "`getUserMedia()` is a powerful feature that can only be used in secure contexts; in insecure contexts, `navigator.mediaDevices` is `undefined`, preventing access to `getUserMedia()`."
- "A secure context is, in short, a page loaded using HTTPS or the `file:///` URL scheme, or a page loaded from `localhost`."
- "If the user denies permission, or matching media is not available, then the promise is rejected with `NotAllowedError` or `NotFoundError` respectively."
- Exceptions: `AbortError`, `InvalidStateError`, `NotAllowedError`, `NotFoundError`, `NotReadableError`, `OverconstrainedError` (has a `constraint` property), `SecurityError`, `TypeError`.
- stop(): "Calling `stop()` tells the user agent that the track's source—whatever that source may be, including files, network streams, or a local camera or microphone—is no longer needed by the `MediaStreamTrack`."

## Pattern (*Note (ours)*; tested with Chromium's fake camera in `knowledge/ux-designer-apple-hig/examples/03-camera-permission-flow/`)
```js
const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } }, audio: false });
video.srcObject = stream; await video.play();
const frame = await createImageBitmap(video);                  // one frame, then:
stream.getTracks().forEach((t) => t.stop());                   // readyState → 'ended', camera light off
```
- Use `ideal`, not `exact`: `exact` causes `OverconstrainedError` on laptops without a rear camera.
- Netlify serves HTTPS, so production is a secure context. For local testing use `localhost`/`127.0.0.1` (both trustworthy), not a LAN IP over http.
- Stop the tracks on capture, on cancel and on `visibilitychange` → hidden.

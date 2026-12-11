# Privacy and asking for the camera

> **Source (official):** Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/privacy
> **Read from (the JSON the HIG pages render from):** https://developer.apple.com/tutorials/data/design/human-interface-guidelines/privacy.json
> **Retrieved:** 2026-12-11. Quotes are verbatim; *For the restorer (ours)* marks how we apply them. Those parts are verified by the examples in `../examples/`.
> **Also (web mechanics):** MDN `MediaDevices.getUserMedia()` https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia (read from https://github.com/mdn/content/blob/main/files/en-us/web/api/mediadevices/getusermedia/index.md)

## Verbatim
- "Privacy is paramount: it's critical to be transparent about the privacy-related data and resources you require and essential to protect the data people allow you to access."
- "**Request permission only when your app clearly needs access to the data or resource.** … Ideally, wait to request permission until people actually use an app feature that requires access."
- "**Write copy that clearly describes how your app uses the ability, data, or resource you're requesting.**"
- Pre-alert screens: "Ideally, the current context helps people understand why you're requesting their permission. If it's essential to provide additional details, you can display a custom screen or window before the system alert appears." "**Include only one button and make it clear that it opens the system alert.** … Another type of manipulation is using a term like "Allow" to title the custom screen's button."

## getUserMedia errors to design for (MDN exceptions list)
`NotAllowedError` (the user or a policy blocked it), `NotFoundError` (no camera), `NotReadableError` (the camera is in use or broken), `OverconstrainedError`, `SecurityError` (insecure context), `AbortError`. getUserMedia exists only in **secure contexts** (HTTPS or localhost).

## For the restorer (ours), proven in `../examples/03-camera-permission-flow/`
1. Nothing asks for the camera on launch. **Take photo** is a normal button.
2. First tap → small pre-prompt sheet: "Take a photo of a print. The camera image stays on this device." One button: **Continue** (not "Allow"). The system prompt follows it.
3. Denied (`NotAllowedError`) → inline message: "Camera access is off for this site. You can turn it on in your browser's site settings, or upload a photo instead." [Upload photo]. Never re-prompt in a loop.
4. No camera (`NotFoundError`) → hide Take photo; offer Upload.
5. In use (`NotReadableError`) → "Your camera is being used by another app. Close it and try again." [Try again]
6. After capture **or** cancel → stop every track (the camera light goes off).

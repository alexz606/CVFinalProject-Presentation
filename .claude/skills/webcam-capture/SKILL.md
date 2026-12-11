---
name: webcam-capture
description: "Capture a photo with the webcam via getUserMedia: secure context, facingMode, permission and device errors, single-frame grab with createImageBitmap, and stopping tracks. Use when building the camera flow."
metadata:
  roster-id: F3
  owner: frontend-engineer
  shared-by: [ux-designer-apple-hig, privacy-security-reviewer]
---
# Webcam capture

- HTTPS only (Netlify provides it; localhost works for dev). `navigator.mediaDevices` is undefined in insecure contexts.
- `getUserMedia({video: {facingMode: 'environment', width: {ideal: 1920}}})` → `<video playsinline muted>`.
- Errors: `NotAllowedError` (denied) → explain how to allow and offer upload; `NotFoundError` (no camera); `NotReadableError` (in use).
- Capture: `createImageBitmap(video)` → send to the worker (crop/flatten via the contours skill) → confirm the crop.
- Always `stream.getTracks().forEach(t => t.stop())` on capture, cancel or route change.
- Frames never leave the device. Ask for the camera only after the user taps "Use camera".

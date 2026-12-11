# Example 03: asking for the camera the HIG way

**What good looks like** (`../../docs/04-privacy-and-camera-permission.md`)
- **Nothing** asks for the camera on launch. The request happens only when the user taps **Take photo**.
- The first time, a pre-prompt sheet explains why and promises that nothing leaves the device. It has **exactly one button, "Continue"** (not "Allow"), which leads straight to the system prompt.
- Each failure has its own message that says what to do, and focus moves to **Upload photo**: `NotAllowedError` → how to re-enable; `NotFoundError` → hide Take photo; `NotReadableError` → close the other app.
- After Capture **or** Cancel, every track is stopped (`readyState === 'ended'`), so the camera light goes off.

Files: `public/index.html`, `camera-flow.test.mjs`.

How it is tested in headless Chromium: the grant path uses Chromium's **fake camera** (`--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`) and counts `getUserMedia` calls. The three error paths replace `getUserMedia` with a rejection of that `DOMException` name, because headless Chromium can't be made to deny or unplug a camera on demand. That part is a simulation, and is labelled as one.

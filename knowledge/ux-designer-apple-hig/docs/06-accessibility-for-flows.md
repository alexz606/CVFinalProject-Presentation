# Accessibility for flows

> **Source (official):** Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/accessibility
> **Read from (the JSON the HIG pages render from):** https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json
> **Retrieved:** 2026-12-11. Quotes are verbatim; *For the restorer (ours)* marks how we apply them. Those parts are verified by the examples in `../examples/`.

## Verbatim
- "Describe your app's interface and content for VoiceOver."
- Control sizes: iOS/iPadOS default "44x44 pt", minimum "28x28 pt".
- "Convey information with more than color alone."
- "Be cautious with fast-moving and blinking animations."
- "Support mobility-related assistive technologies. Features like VoiceOver, AssistiveTouch, Full Keyboard Access, Pointer Control, and Switch Control offer alternative ways for people with low mobility to interact with their devices."

## For the restorer (ours): flow-level checklist
- Every flow can be completed with **keyboard only**: Tab order follows the visual order, Enter/Space activate, and Esc closes sheets.
- After a sheet closes, focus returns to the button that opened it (native `<dialog>` does this).
- Status (progress, saved, errors) goes into **one** polite live region. Errors that need action move focus to the message.
- Photos have useful alt text: the user's title, or "Restored photo, saved 11 Dec 2026".
- The compare slider is a real `<input type="range">` (keyboard: arrows/Home/End), not a drag-only div.

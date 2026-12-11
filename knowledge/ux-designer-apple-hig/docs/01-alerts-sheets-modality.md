# Alerts, sheets and modality

> **Source (official):** Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/alerts https://developer.apple.com/design/human-interface-guidelines/sheets https://developer.apple.com/design/human-interface-guidelines/modality
> **Read from (the JSON the HIG pages render from):** https://developer.apple.com/tutorials/data/design/human-interface-guidelines/alerts.json https://developer.apple.com/tutorials/data/design/human-interface-guidelines/sheets.json https://developer.apple.com/tutorials/data/design/human-interface-guidelines/modality.json
> **Retrieved:** 2026-12-11. Quotes are verbatim; *For the restorer (ours)* marks how we apply them. Those parts are verified by the examples in `../examples/`.
> **Also (web mechanics):** MDN `<dialog>` https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog (read from https://github.com/mdn/content/blob/main/files/en-us/web/html/reference/elements/dialog/index.md)

## Alerts (verbatim)
- "**Use alerts sparingly.** Alerts give people important information, but they interrupt the current task to do so."
- "**Avoid using an alert merely to provide information.** People don't appreciate an interruption from an alert that's informative, but not actionable."
- "**Avoid displaying alerts for common, undoable actions, even when they're destructive.**"
- "In all platforms, alerts display a title, optional informative text, and up to three buttons."
- "Write a title that clearly and succinctly describes the situation."
- "Create succinct, logical button titles. Aim for a one- or two-word title that describes the result of selecting the button."
- "Avoid using OK as the default button title unless the alert is purely informational."
- "Always place the default button on the trailing side of a row or at the top of a stack. Cancel buttons are typically on the leading side of a row or at the bottom of a stack."
- "If there's a destructive action, include a Cancel button to give people a clear, safe way to avoid the action. Always use the title "Cancel" for a button that cancels an alert's action."
- "Use the destructive style to identify a button that performs a destructive action people didn't deliberately choose."

## Sheets and modality (verbatim)
- "A sheet helps people perform a scoped task that's closely related to their current context."
- "Modality is a design technique that presents content in a separate, dedicated mode that prevents interaction with the parent view and requires an explicit action to dismiss."
- "**Present content modally only when there's a clear benefit.**" "**Aim to keep modal tasks simple, short, and streamlined.**"

## Web mechanics (MDN, verbatim)
- "Modal dialog boxes block interaction with other UI elements, making the rest of the page inert, while non-modal dialog boxes allow interaction with the rest of the page."
- "It is recommended to use the `.show()` or `.showModal()` method to render dialogs, rather than the `open` attribute."
- A dialog opened with `showModal()` with no `closedby` "behaves as if the value was "closerequest"" (Esc closes it).

## For the restorer (ours)
| Situation | Pattern | Why |
|---|---|---|
| Delete one scan | **No alert.** Delete + "Undo" toast for 5 s | Undoable (HIG) |
| Delete **all** scans | Alert: "Delete all 42 scans?" / "This can't be undone." / [Cancel] [Delete All] (destructive) | Not undoable |
| Cancel a running restore | No alert: nothing is lost (the original is untouched) | Halting has no negative consequence |
| Storage full | Sheet with choices: Delete old scans · Export library · Cancel | Actionable, scoped task |
| New version, other tab open | Non-modal banner "Close other tabs of this app to finish updating" | Informational; must not block |
| Settings / parameters | Non-modal sheet (`dialog.show()`) so the preview stays live | Affects the parent view |

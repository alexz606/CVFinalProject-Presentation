---
name: apple-hig
description: "Apply Apple Human Interface Guidelines principles to this web app: clarity, deference, depth; navigation, toolbars, sheets, alerts, feedback and progressive disclosure. Use when designing any interaction or reviewing a screen."
metadata:
  roster-id: E4
  owner: ux-designer-apple-hig
  shared-by: [ui-designer-apple-liquid-glass]
---
# Apple HIG for this web app

- **Deference**: the photo is the hero. Chrome is minimal and translucent.
- **Clarity**: one primary action per screen (Add photo → Restore → Save). Secondary actions go in a menu.
- **Navigation**: two places only, **Library** and **Editor**. A back/close control on the top-left of the editor.
- **Sheets** for settings and export. **Alerts** only for destructive confirmations ("Delete 3 scans?") with Cancel as the default.
- **Feedback**: progress with the step name ("Removing scratches…"), haptic-like micro-motion on success, non-blocking toasts for saves.
- **Progressive disclosure**: presets first. "Adjust" reveals the 4 sliders.
- Use platform-familiar words: "Done", "Cancel", "Delete", "Share", "Export".

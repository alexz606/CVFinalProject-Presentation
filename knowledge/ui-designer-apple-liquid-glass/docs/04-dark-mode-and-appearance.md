# Dark Mode and appearance

> **Source (official):** Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/dark-mode
> **Read from (the JSON the HIG pages render from):** https://developer.apple.com/tutorials/data/design/human-interface-guidelines/dark-mode.json
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Web translation (ours)* marks how we apply them in CSS. Those parts are verified by the examples in `../examples/`.

## Verbatim
- "Dark Mode is a systemwide appearance setting that uses a dark color palette to provide a comfortable viewing experience tailored for low-light environments."
- "**Avoid offering an app-specific appearance setting.** An app-specific appearance mode option creates more work for people because they have to adjust more than one setting … Worse, they may think your app is broken because it doesn't respond to their systemwide appearance choice."
- "Ensure that your app looks good in both appearance modes. … people can choose the Auto appearance setting, which switches between the light and dark appearances … potentially while your app is running."
- "Test your content … in Dark Mode with Increase Contrast and Reduce Transparency turned on (both separately and together)."
- "Embrace colors that adapt to the current appearance."

## Web translation (ours)
- Follow the system only: `:root { color-scheme: light dark; }` plus `@media (prefers-color-scheme: dark) { :root { --…: … } }`. **No in-app theme toggle.**
- Tokens are semantic (`--label`, `--label-secondary`, `--surface`, `--accent`), never `--gray-700`.
- Photos are content: never tint or invert them in dark mode. Only the chrome changes.
- Test the 4 combinations (light/dark × transparency normal/reduced). `../examples/02-glass-toolbar-css/` checks them in Chromium with emulated media features.

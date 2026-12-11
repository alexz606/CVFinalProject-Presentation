# Motion, Reduce Motion and Reduce Transparency

> **Source (official):** Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/motion https://developer.apple.com/design/human-interface-guidelines/accessibility
> **Read from (the JSON the HIG pages render from):** https://developer.apple.com/tutorials/data/design/human-interface-guidelines/motion.json https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Web translation (ours)* marks how we apply them in CSS. Those parts are verified by the examples in `../examples/`.
> **Also:** MDN `prefers-reduced-motion` and `prefers-reduced-transparency` (https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion, …/prefers-reduced-transparency; read from github.com/mdn/content files/en-us/web/css/reference/at-rules/@media/…/index.md).

## HIG (verbatim)
- "Add motion purposefully, supporting the experience without overshadowing it. Don't add motion for the sake of adding motion."
- "**Make motion optional.** Not everyone can or wants to experience the motion in your app or game, so it's essential to avoid using it as the only way to communicate important information."
- "Aim for brevity and precision in feedback animations."
- Accessibility: "Be cautious with fast-moving and blinking animations. … People who are prone to these effects can turn on the Reduce Motion accessibility setting."

## MDN (verbatim)
- `prefers-reduced-motion`: values `no-preference` and `reduce`, where `reduce` "Indicates that a user has enabled the setting on their device for reduced motion."
- `prefers-reduced-transparency` is marked **experimental** on MDN. Where it is set: "In macOS: System Settings > Accessibility > Display > Reduce transparency." "In iOS: Settings > Accessibility > Display & Text Size > Reduce Transparency."

## Web translation (ours)
```css
:root { --dur-fast: 150ms; --dur-base: 250ms; --ease: cubic-bezier(.2,.8,.2,1); }
@media (prefers-reduced-motion: reduce) { :root { --dur-fast: 0ms; --dur-base: 0ms; } }
```
- Progress never relies on motion alone: a determinate bar **plus** "Step 2 of 4 · Removing scratches" text.
- Because `prefers-reduced-transparency` is experimental, the solid fallback must also be the `@supports not (backdrop-filter…)` path.

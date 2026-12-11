# Color and contrast

> **Source (official):** Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/color https://developer.apple.com/design/human-interface-guidelines/accessibility
> **Read from (the JSON the HIG pages render from):** https://developer.apple.com/tutorials/data/design/human-interface-guidelines/color.json https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Web translation (ours)* marks how we apply them in CSS. Those parts are verified by the examples in `../examples/`.
> **Also:** MDN "Color contrast" https://developer.mozilla.org/en-US/docs/Web/Accessibility/Guides/Understanding_WCAG/Perceivable/Color_contrast (read from https://github.com/mdn/content/blob/main/files/en-us/web/accessibility/guides/understanding_wcag/perceivable/color_contrast/index.md) and the WCAG 2.2 definitions of *relative luminance* and *contrast ratio* (read from https://github.com/w3c/wcag/blob/main/guidelines/terms/20/relative-luminance.html and .../contrast-ratio.html).

## HIG (verbatim)
- "Avoid using the same color to mean different things. Use color consistently throughout your interface, especially when you use it to help communicate information like status or interactivity."
- "Avoid redefining the semantic meanings of dynamic system colors."
- Liquid Glass color: "Apply color sparingly to the Liquid Glass material, and to symbols or text on the material. If you apply color, reserve it for elements that truly benefit from emphasis, such as status indicators or primary actions. To emphasize primary actions, apply color to the background rather than to symbols or text."
- Accessibility: "Convey information with more than color alone."
- Minimum contrast table (Accessibility):

| Text size | Text weight | Minimum contrast ratio |
|---|---|---|
| Up to 17 pts | All | 4.5:1 |
| 18 pts | All | 3:1 |
| All | Bold | 3:1 |

- "If your app supports Dark Mode, make sure to check the minimum contrast in both light and dark appearances."

## WCAG (via MDN, verbatim)
- 1.4.3 (AA): "Text and its background should have a contrast ratio of at least 4.5:1." "Larger text is defined as at least 18pt, or 14pt bold" → 3:1.
- 1.4.11 (AA): "There should be a minimum color contrast ratio of 3 to 1 for user interface components and graphical objects."

## Formula (WCAG definitions, verbatim)
- Relative luminance: "L = 0.2126 * R + 0.7152 * G + 0.0722 * B where … if RsRGB <= 0.04045 then R = RsRGB/12.92 else R = ((RsRGB+0.055)/1.055) ^ 2.4", with "RsRGB = R8bit/255".
- Contrast ratio: "(L1 + 0.05) / (L2 + 0.05), where L1 is the relative luminance of the lighter of the colors, and L2 is the relative luminance of the darker". "Contrast ratios can range from 1 to 21."

Implemented and unit-tested in `../examples/01-tokens-contrast/contrast.mjs`. Every token pair in light and dark is checked there.

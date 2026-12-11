# Typography

> **Source (official):** Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/typography
> **Read from (the JSON the HIG pages render from):** https://developer.apple.com/tutorials/data/design/human-interface-guidelines/typography.json
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Web translation (ours)* marks how we apply them in CSS. Those parts are verified by the examples in `../examples/`.

## Verbatim
- "Use font sizes that most people can read easily. … Follow the recommended default and minimum text sizes for each platform."

| Platform | Default size | Minimum size |
|---|---|---|
| iOS, iPadOS | 17 pt | 11 pt |
| visionOS | 17 pt | 12 pt |

- "In general, avoid light font weights. … prefer Regular, Medium, Semibold, or Bold font weights, and avoid Ultralight, Thin, and Light font weights."
- "San Francisco (SF) is a sans serif typeface family that includes the SF Pro, SF Compact, SF Arabic, SF Armenian, SF Georgian, SF Hebrew, and SF Mono variants."

## Web translation (ours)
- Font stack: `font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;` On Apple devices `system-ui` resolves to SF, and we ship **no font files** (privacy, size). [verify per browser]
- 1 pt in the HIG ≈ 1 CSS px at 1× on the web. Body text = `17px` (`--font-body`); footnote minimum = `11px` (`--font-min`). Express sizes in `rem` so browser zoom/text size settings scale them.
- Weights: 400/500/600/700 only (tokens `--weight-*`); no 100–300.
- Scale (tokens): large title 34, title 28/22/20, headline 17 semibold, body 17, callout 16, subhead 15, footnote 13, caption 12/11. These match the iOS default Dynamic Type "Large" sizes [verify against the HIG typography spec tables].

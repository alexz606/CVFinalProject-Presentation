# Liquid Glass and materials

> **Source (official):** Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/materials
> **Read from (the JSON the HIG pages render from):** https://developer.apple.com/tutorials/data/design/human-interface-guidelines/materials.json
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Web translation (ours)* marks how we apply them in CSS. Those parts are verified by the examples in `../examples/`.

## Verbatim
- "A material is a visual effect that creates a sense of depth, layering, and hierarchy between foreground and background elements."
- "Liquid Glass forms a distinct functional layer for controls and navigation elements — like tab bars and sidebars — that floats above the content layer, establishing a clear visual hierarchy between functional elements and content."
- "**Don't use Liquid Glass in the content layer.** … including it in the content layer can result in unnecessary complexity and a confusing visual hierarchy. Instead, use Standard materials for elements in the content layer."
- "**Use Liquid Glass effects sparingly.** … If you apply Liquid Glass effects to a custom control, do so sparingly."
- "**Only use clear Liquid Glass for components that appear over visually rich backgrounds.** Liquid Glass provides two variants — regular and clear."
- "The regular variant blurs and adjusts the luminosity of background content to maintain legibility of text and other foreground elements. … Most system components use this variant."
- "The clear variant is highly translucent, which is ideal for prioritizing the visibility of the underlying content … Use this variant for components that float above media backgrounds — such as photos and videos."
- "For optimal contrast and legibility, determine whether to add a dimming layer behind components with clear Liquid Glass: If the underlying content is bright, consider adding a dark dimming layer of 35% opacity."
- iOS also has "four standard materials — ultra-thin, thin, regular (default), and thick — which you can use in the content layer".

## Where glass goes in the Old Photo Restorer (*Web translation (ours)*)
| Layer | Surface | Material |
|---|---|---|
| Controls | top toolbar, bottom action bar, floating "Restore" button | **regular glass** (blur + luminosity + tint) |
| Controls over the photo | compare-slider handle, viewer close button | **clear glass + dimming** (but see the contrast finding below) |
| Content | photo, library grid, settings lists | **no glass**: solid or standard material |
| Modal | sheets | standard material (thick), solid when transparency is reduced |

## CSS recipe (*Web translation (ours)*, see `../examples/02-glass-toolbar-css/`)
```css
.glass {                                   /* regular variant */
  background: var(--glass-tint);           /* e.g. rgb(255 255 255 / .72) light, rgb(28 28 30 / .72) dark */
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(180%);   /* Safari needs the prefix [verify for current Safari] */
  backdrop-filter: blur(var(--glass-blur)) saturate(180%);
  border: 0.5px solid var(--glass-edge);  box-shadow: var(--glass-shadow);
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass { background: var(--surface-solid); }           /* no blur → solid */
}
@media (prefers-reduced-transparency: reduce) {
  .glass { background: var(--surface-solid); backdrop-filter: none; -webkit-backdrop-filter: none; }
}
```
MDN: "The `backdrop-filter` CSS property lets you apply graphical effects such as blurring or color shifting to the area behind an element. Because it applies to everything *behind* the element, to see the effect the element or its background needs to be transparent or partially transparent." (https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter)

## Contrast finding (*ours, computed in `../examples/01-tokens-contrast/`*)
A 35% black dimming layer over a **white** area of a photo gives white text only about **2.4:1**. That fails the 4.5:1 text minimum and the 3:1 icon minimum. Worst-case (white photo) requirements:
- white **text** (≤17 pt) needs a dim of at least **54%** (opaque black share);
- white **icons/large text** need at least **42%**.

So clear glass over photos may carry **icons only** with a ≥ 42% dim. Text labels go on regular glass (our tokens: 72% tint, checked over black and white photos) or on a solid surface.

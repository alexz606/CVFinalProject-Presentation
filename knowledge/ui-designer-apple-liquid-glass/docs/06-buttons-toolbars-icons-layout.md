# Buttons, toolbars, icons and layout

> **Source (official):** Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/buttons https://developer.apple.com/design/human-interface-guidelines/toolbars https://developer.apple.com/design/human-interface-guidelines/icons https://developer.apple.com/design/human-interface-guidelines/layout
> **Read from (the JSON the HIG pages render from):** https://developer.apple.com/tutorials/data/design/human-interface-guidelines/buttons.json https://developer.apple.com/tutorials/data/design/human-interface-guidelines/toolbars.json https://developer.apple.com/tutorials/data/design/human-interface-guidelines/icons.json https://developer.apple.com/tutorials/data/design/human-interface-guidelines/layout.json
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Web translation (ours)* marks how we apply them in CSS. Those parts are verified by the examples in `../examples/`.

## Buttons (verbatim)
- "Make buttons easy for people to use. It's essential to include enough space around a button so that people can visually distinguish it from surrounding components and content."
- Accessibility, control sizes: iOS/iPadOS "44x44 pt" default, "28x28 pt" minimum.
- "In general, use a button that has a prominent visual style for the most likely action in a view."
- "Use style — not size — to visually distinguish the preferred choice among multiple options."
- "Avoid applying a similar color to button labels and content layer backgrounds. If your app already has bright, colorful content in the content layer, prefer using the default monochromatic appearance of button labels."

## Toolbars (verbatim)
- "Choose items deliberately to avoid overcrowding." "Minimize the number of groups. … In general, aim for a maximum of three."
- "Don't title windows with your app name."
- "Avoid applying a similar color to toolbar item labels and content layer backgrounds."

## Icons (verbatim)
- "Create a recognizable, highly simplified design."
- "Maintain visual consistency across all interface icons in your app. … use a consistent size, level of detail, stroke thickness (or weight), and perspective."
- "In general, match the weights of interface icons and adjacent text."
- "If you create a custom interface icon, use a vector format like PDF or SVG."

## Layout (verbatim)
- "Order content by relative importance."
- "Use progressive disclosure to make layouts cleaner and easier to interact with."
- "Differentiate controls from content. Take advantage of the Liquid Glass material … Instead of applying a solid or semi-opaque background color beneath controls, use a scroll edge effect."

## Web translation (ours)
- Hit targets: `min-width/min-height: 44px` for every toolbar button (checked in `../examples/02-glass-toolbar-css/`).
- One prominent (accent-filled) button per view: **Restore** on the editor, **Save** on the result.
- Monochrome glyph labels (`--label`) on glass over photos; never accent-coloured glyphs over colourful photos.
- Inline SVG icons on a 24-unit grid, `stroke-width: 1.75`, `stroke-linecap: round`, `currentColor`.
- Toolbar groups: leading (Library), center (title of the scan, not "Old Photo Restorer"), trailing (Compare, Share/Export).

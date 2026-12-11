# Sliders and parameter controls

> **Source (official):** Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/sliders
> **Read from (the JSON the HIG pages render from):** https://developer.apple.com/tutorials/data/design/human-interface-guidelines/sliders.json
> **Retrieved:** 2026-12-11. Quotes are verbatim; *For the restorer (ours)* marks how we apply them. Those parts are verified by the examples in `../examples/`.
> **Also:** MDN `<input type="range">` https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/range (read from https://github.com/mdn/content/blob/main/files/en-us/web/html/reference/elements/input/range/index.md)

## Verbatim
- "A slider is a horizontal track with a control, called a thumb, that people can adjust between a minimum and maximum value."
- "A slider can optionally display left and right icons that illustrate the meaning of the minimum and maximum values."
- "**Use familiar slider directions.** … minimum values on the leading side and maximum values on the trailing side."
- "**Consider supplementing a slider with a corresponding text field and stepper.** Especially when a slider represents a wide range of values."

## For the restorer (ours)
- Plain-language controls, never raw OpenCV parameters: **Scratch removal** (Off · Light · Strong), **Noise** (0–100 slider), **Sharpness** (0–100), **Enlarge** (segmented 1× · 2× · 4×).
- Each control maps to `docs/contracts/pipeline-params.md` (owned by the OpenCV.js expert). The UI never exposes `blockSize` or `C`.
- Live preview on a downscaled copy while dragging (debounced, ~150 ms). Run the full-resolution pipeline only on **Restore**.
- `<input type="range">` with a visible `<label>` and an `aria-valuetext` such as "Strong".

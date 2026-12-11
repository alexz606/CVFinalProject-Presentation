# Writing style (MDN writing style guide)

> **Source (official):** https://developer.mozilla.org/en-US/docs/MDN/Writing_guidelines/Writing_style_guide
> **Read from:** https://github.com/mdn/content/blob/main/files/en-us/mdn/writing_guidelines/writing_style_guide/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- "The three Cs of good writing are writing clearly, concisely, and consistently."
  - "**Clear**: Ensure that your writing is clear and simple. In general, use active voice and unambiguous pronouns. Write short sentences, sticking to one idea per sentence. Define new terms, keeping the target audience in, before using them."
  - "**Concise**: … If you provide excessive detail, the page becomes tedious to read and it will rarely be used."
  - "**Consistent**: Ensure you use the same verbiage consistently throughout the page and across multiple pages."
- "Keep the target audience for the content you are writing in mind."
- "In general, add examples or real-life scenarios to better explain the content you are writing."
- Accessible language: "Avoid using spatial and directional words, such as "above", "below", "left", "right", or "here". … Instead, use descriptive phrases that clearly identify the section, concept, or element being referenced."
- Headings: "Use these markdown heading levels in decreasing order without skipping levels: `##`, then `###`, and then `####`." "`##` is the highest level allowed because `#` is reserved for the page title." "We recommend to not add more than three levels of headers."
- "**Don't create single subsections.** … It's either two subheadings or more or none at all."
- "**Don't create "bumping heads".** These are headings followed immediately by a subheading, with no content text in between them."

## House rules for this project (*Note (ours)*)
- Two audiences, two voices. **Help page** (people restoring family photos): plain words, no "Wasm", "IndexedDB" or "worker". Say "the restoration engine", "your library on this device". **docs/** (the team): exact names (`cv.Mat`, `onversionchange`), tables, testable statements.
- Name UI exactly as it appears, in bold: **Restore**, **Save**, Chrome's **Application** panel → **Storage** → **Clear site data**.
- Every claim about a browser or library either links to its source or is marked **[verify]**.
- These rules are enforced by `../examples/01-docs-linter/`, which every knowledge note in this repository passes.

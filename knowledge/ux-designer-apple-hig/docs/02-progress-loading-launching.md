# Progress, loading and launching

> **Source (official):** Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/progress-indicators https://developer.apple.com/design/human-interface-guidelines/loading https://developer.apple.com/design/human-interface-guidelines/launching
> **Read from (the JSON the HIG pages render from):** https://developer.apple.com/tutorials/data/design/human-interface-guidelines/progress-indicators.json https://developer.apple.com/tutorials/data/design/human-interface-guidelines/loading.json https://developer.apple.com/tutorials/data/design/human-interface-guidelines/launching.json
> **Retrieved:** 2026-12-11. Quotes are verbatim; *For the restorer (ours)* marks how we apply them. Those parts are verified by the examples in `../examples/`.
> **Also:** MDN `<progress>` https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/progress and `aria-live` https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-live (read from github.com/mdn/content: files/en-us/web/html/reference/elements/progress/index.md, files/en-us/web/accessibility/aria/reference/attributes/aria-live/index.md)

## Progress (verbatim)
- Types: "Determinate, for a task with a well-defined duration, such as a file conversion"; "Indeterminate, for unquantifiable tasks, such as loading or synchronizing complex data".
- "**When possible, use a determinate progress indicator.**"
- "**Be as accurate as possible when reporting advancement.** … Showing 90 percent completion in five seconds and the last 10 percent in 5 minutes can make people wonder if your app is still working and can even feel deceptive."
- "**Keep progress indicators moving so people know something is continuing to happen.** People tend to associate a stationary indicator with a stalled process or a frozen app. If a process stalls for some reason, provide feedback that helps people understand the problem and what they can do about it."
- "**When possible, switch a progress bar from indeterminate to determinate.**"
- "**Don't switch from the circular style to the bar style.**"
- "Avoid vague terms like loading or authenticating because they seldom add value."
- "**When it's feasible, let people halt processing.** If people can interrupt a process without causing negative side effects, include a Cancel button."

## Loading and launching (verbatim)
- "The best content-loading experience finishes before people become aware of it."
- "**Show something as soon as possible.** If you make people wait for loading to complete before displaying anything, they can interpret the lack of content as a problem."
- "**Let people do other things in your app or game while they wait for content to load.**"
- "**Launch instantly.** People want to start interacting with your app or game right away."

## Web mechanics (MDN, verbatim)
- `<progress max="100" value="70">70%</progress>`: "If there is no `value` attribute, the progress bar is indeterminate."
- `aria-live`: "When the accessibility API recognizes a change to the live region above, it will announce the contents of that live region based on the value of the attribute. The element is **not** given focus."

## For the restorer (ours), proven in `../examples/02-progress-and-cancel/`
- **Launch:** show the library from IndexedDB at once. Load opencv.js (≈10 MB) in the worker **in the background**. Show "Preparing the restoration engine…" in a small status line only if the user presses Restore before it is ready.
- **Restore:** one bar, determinate by pipeline stage ("Step 2 of 4 · Removing scratches"), updated by worker `progress` messages. Text in a polite live region, plus a **Cancel** button that is focusable and works by keyboard.
- **Stall:** no progress message for 15 s → "This is taking longer than usual." [Keep waiting] [Cancel]. After the timeout → error state with Try again.

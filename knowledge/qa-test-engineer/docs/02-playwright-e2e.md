# Playwright: end-to-end in Chromium

> **Source (official):** https://playwright.dev/docs/writing-tests, https://playwright.dev/docs/test-assertions, https://playwright.dev/docs/api/class-browsercontext, https://playwright.dev/docs/test-configuration, https://playwright.dev/docs/test-webserver
> **Read from (the file the page is generated from):** https://github.com/microsoft/playwright/blob/main/docs/src/writing-tests-js.md, …/test-assertions-js.md, …/api/class-browsercontext.md, …/test-configuration-js.md, …/test-webserver-js.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- Test isolation: "Pages are isolated between tests due to the Browser Context, which is equivalent to a brand new browser profile. Every test gets a fresh environment, even when multiple tests run in a single browser."
- "Playwright also includes web-specific async matchers that will wait until the expected condition is met." `await expect(page.getByTestId('status')).toHaveText('Submitted');`: "Playwright will be re-testing the element … until the fetched element has the "Submitted" text."
- "Playwright allows creating isolated non-persistent browser contexts with `Browser.newContext` method. Non-persistent browser contexts don't write any browsing data to disk."
- "Playwright comes with a `webServer` option in the config file which gives you the ability to launch a local dev server before running your tests."

## How we use it (*Note (ours)*)
- In CI we use `@playwright/test` with `projects: [chromium, firefox, webkit]` and `webServer: { command: 'npx serve public -l 4173', url: 'http://127.0.0.1:4173' }` [verify the CLI flags of the server you choose].
- In this knowledge folder `@playwright/test` is not installed, so the examples drive the **`playwright` library** (`chromium.launch()`, `browser.newContext()`) from `node:test`. Same browser, same API; the difference is that we wait explicitly with `locator.waitFor()` / `page.waitForFunction()` instead of `expect(...).toHaveText` auto-retry.
- **Prefer role/label locators** (`getByRole('button', { name: 'Restore' })`). They test accessibility at the same time.
- Each test gets a new context, so IndexedDB starts empty. To test **persistence**, reload the page **within** one context.
- Camera: launch with `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream` (Chromium only).

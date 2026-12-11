# Static app with ES modules (no build step)

> **Source (official):** https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules
> **Read from (the file the page is generated from):** https://github.com/mdn/content/blob/main/files/en-us/web/javascript/guide/modules/index.md
> **Retrieved:** 2026-12-11. Quotes are verbatim; *Note (ours)* marks our additions, each verified by the examples in `../examples/`.

## Verbatim
- Modules "are automatically in strict mode".
- "The file extension doesn't matter on the web—JavaScript is identified by the `Content-Type` header, and modules are identified by the `type="module"` attribute in the `<script>` tag. To get modules to work correctly in a browser, you need to make sure that your server is serving them with a `Content-Type` header that contains a JavaScript MIME type such as `text/javascript`. If you don't, you'll get a strict MIME type checking error."
- "Most servers automatically set the correct type for `.js` files, but some don't for `.mjs` files." MDN keeps to `.js`.
- *Note (ours), verified in `../examples/03-module-mime-check/`:* opening `index.html` from `file://` does **not** run the module graph in Chromium (module fetches are CORS-mode, and `file://` is an opaque origin). Always use a local server (`npx serve`, `python3 -m http.server`, or `netlify dev`). The Worker() page confirms that module scripts are "Fetched asynchronously using CORS".

## Our app shell (*Note (ours)*)
```html
<script type="module" src="/js/main.js"></script>          <!-- the page: ES modules -->
```
```js
// /js/main.js
import { openDB } from './storage.js';
import { WorkerClient } from './worker-client.js';
const engine = new WorkerClient('/js/cv-worker.js');      // the worker: CLASSIC (opencv.js uses importScripts)
```
- Name files `.js`. Keep `/vendor/opencv-<version>.js` version-named (immutable cache); the app's own `.js` revalidates (see netlify-deploy-engineer knowledge).
- Proven in `../examples/03-module-mime-check/`: modules load with `text/javascript` and are **refused** with `text/plain`. Check the Netlify response headers after every deploy.

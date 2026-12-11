// Tiny static file server for the runnable examples.
// serve(dir, { headers: { '/path': { 'Header': 'value' } }, mime: { '.wasm': 'application/wasm' },
//             extra: { '/vendor/opencv.js': '/abs/path/opencv.js' },   // mount single files from elsewhere
//             delay: { '/vendor/opencv.js': 10000 } })                  // simulate a very slow network (ms)
// `headers` may also be a function (urlPath) => { Header: value }.
// Returns { url, close }. Per-path headers let examples prove MIME / CSP / caching behaviour.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain',
};

export async function serve(dir, { headers = {}, mime = {}, extra = {}, delay = {} } = {}) {
  const server = http.createServer(async (req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (delay[urlPath]) await new Promise((r) => setTimeout(r, delay[urlPath]));
    const file = extra[urlPath] ?? path.join(dir, urlPath === '/' ? '/index.html' : urlPath);
    if (!extra[urlPath] && !file.startsWith(path.resolve(dir))) { res.writeHead(403).end(); return; }
    try {
      const body = await fs.readFile(file);
      const ext = path.extname(file);
      res.setHeader('Content-Type', mime[ext] ?? TYPES[ext] ?? 'application/octet-stream');
      const extraHeaders = typeof headers === 'function' ? headers(urlPath) : headers[urlPath];
      for (const [k, v] of Object.entries(extraHeaders ?? {})) res.setHeader(k, v);
      res.writeHead(200).end(body);
    } catch { res.writeHead(404).end('not found'); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }) };
}

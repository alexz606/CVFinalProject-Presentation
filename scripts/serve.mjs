// Local static server for public/ that applies the SAME headers Netlify will, parsed from netlify.toml
// with Netlify's own parser (@netlify/headers-parser). Every matching rule is applied in file order.
// CLI:  node scripts/serve.mjs [port]      (default 8080)
// API:  const s = await startServer({ port: 0, transform }); s.url; await s.close();
//       transform(urlPath, Buffer) => Buffer lets tests simulate a new deploy (e.g. a new DB version).
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAllHeaders } from '@netlify/headers-parser';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8',
  '.pb': 'application/octet-stream', '.ico': 'image/x-icon',
};

export async function loadNetlifyHeaders(configPath = path.join(ROOT, 'netlify.toml')) {
  const { headers, errors } = await parseAllHeaders({ headersFiles: [], netlifyConfigPath: configPath, minimal: false });
  if (errors.length) throw new Error(errors.map((e) => e.message).join('\n'));
  return headers;
}

export async function startServer({ port = 0, host = '127.0.0.1', transform } = {}) {
  const rules = await loadNetlifyHeaders();
  const server = http.createServer(async (req, res) => {
    let urlPath;
    try { urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
    // Netlify "pretty URLs": /how-it-works serves how-it-works.html
    let file = path.join(PUBLIC, urlPath.endsWith('/') ? urlPath + 'index.html' : urlPath);
    if (!file.startsWith(PUBLIC)) { res.writeHead(403).end(); return; }
    try { if ((await fs.stat(file)).isDirectory()) file = path.join(file, 'index.html'); }
    catch { if (!path.extname(file)) file += '.html'; }
    try {
      let body = await fs.readFile(file);
      if (transform) body = transform(urlPath, body) ?? body;
      res.setHeader('Content-Type', TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream');
      for (const r of rules) if (r.forRegExp.test(urlPath)) for (const [k, v] of Object.entries(r.values)) res.setHeader(k, v);
      res.writeHead(200).end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found');
    }
  });
  await new Promise((r) => server.listen(port, host, r));
  const url = `http://${host}:${server.address().port}`;
  return { url, server, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }) };
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const { url } = await startServer({ port: Number(process.argv[2] ?? 8080) });
  console.log(`Old Photo Restorer at ${url}  (headers from netlify.toml; Ctrl+C to stop)`);
}

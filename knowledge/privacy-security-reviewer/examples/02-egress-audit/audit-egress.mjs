// Static egress audit: finds code or markup that could send data off the device or load third-party code.
// Usage: node audit-egress.mjs <dir>   (exit code 1 if anything is found)
import fs from 'node:fs';
import path from 'node:path';

const RULES = [
  { id: 'external-load', re: /<(script|link|img|iframe|audio|video|source)\b[^>]*\b(src|href)\s*=\s*["']https?:\/\//gi, why: 'loads a third-party resource' },
  { id: 'external-import', re: /\bimport\s*(?:[^'"]*from\s*)?\(?\s*["']https?:\/\//g, why: 'imports code from another origin' },
  { id: 'external-request', re: /\b(fetch|importScripts|new\s+(?:WebSocket|EventSource|Worker))\s*\(\s*[`'"](?:https?|wss?):\/\//g, why: 'network request to another origin' },
  { id: 'beacon', re: /navigator\.sendBeacon\s*\(/g, why: 'sendBeacon is for analytics' },
  { id: 'xhr', re: /new\s+XMLHttpRequest\s*\(/g, why: 'XHR: use fetch to same-origin only, and justify it' },
  { id: 'analytics', re: /\b(gtag|googletagmanager|google-analytics|plausible|segment\.com|mixpanel|sentry|hotjar|posthog)\b/gi, why: 'analytics/telemetry' },
  { id: 'secret', re: /\b(AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{30,}|AIza[0-9A-Za-z_-]{30,})\b/g, why: 'looks like an API key' },
];
const TEXT = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg']);

export function auditDir(dir, { ignore = ['vendor', 'node_modules'] } = {}) {
  const findings = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!ignore.includes(e.name)) walk(p); continue; }
      if (!TEXT.has(path.extname(e.name))) continue;
      const lines = fs.readFileSync(p, 'utf8').split('\n');
      lines.forEach((line, i) => {
        for (const r of RULES) { r.re.lastIndex = 0; if (r.re.test(line)) findings.push({ file: path.relative(dir, p), line: i + 1, rule: r.id, why: r.why }); }
      });
    }
  };
  walk(dir);
  return findings;
}

if (process.argv[1] === new URL(import.meta.url).pathname && process.argv[2]) {
  const f = auditDir(process.argv[2]);
  for (const x of f) console.log(`${x.file}:${x.line}  ${x.rule}  (${x.why})`);
  process.exit(f.length ? 1 : 0);
}

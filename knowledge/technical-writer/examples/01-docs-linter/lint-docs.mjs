// Docs linter implementing the MDN style rules and GitHub's anchor rules (see ../../docs/01-02).
// Usage: node lint-docs.mjs <file-or-dir>...   (exit 1 on problems)
import fs from 'node:fs';
import path from 'node:path';

// GitHub: lower-case; spaces → '-'; other punctuation removed; markup removed; duplicates get -1, -2 …
export function githubSlug(heading, seen = new Map()) {
  const text = heading.replace(/`([^`]*)`/g, '$1').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, '$1');
  let slug = text.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
  const n = seen.get(slug) ?? 0; seen.set(slug, n + 1);
  return n === 0 ? slug : `${slug}-${n}`;
}

export function parseMd(text) {
  const lines = text.split('\n'); const headings = []; let fence = null;
  lines.forEach((line, i) => {
    const f = /^\s*(```+|~~~+)/.exec(line);
    if (f) { if (!fence) fence = f[1][0]; else if (f[1][0] === fence) fence = null; return; }
    if (fence) return;
    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (h) headings.push({ level: h[1].length, text: h[2], line: i + 1 });
  });
  return { lines, headings, unclosedFence: fence !== null };
}

const anchorsCache = new Map();
function anchorsOf(file) {
  if (!anchorsCache.has(file)) { const seen = new Map(); anchorsCache.set(file, new Set(parseMd(fs.readFileSync(file, 'utf8')).headings.map((h) => githubSlug(h.text, seen)))); }
  return anchorsCache.get(file);
}

export function lintFile(file) {
  const text = fs.readFileSync(file, 'utf8');
  const { lines, headings, unclosedFence } = parseMd(text);
  const p = [];
  const at = (line, msg) => p.push(`${file}:${line}: ${msg}`);
  if (unclosedFence) at(lines.length, 'unclosed code fence');
  const h1 = headings.filter((h) => h.level === 1);
  if (h1.length !== 1 || headings[0]?.level !== 1) at(headings[0]?.line ?? 1, `exactly one '#' title, first (found ${h1.length})`);
  headings.forEach((h, i) => {
    const prev = headings[i - 1];
    if (prev && h.level > prev.level + 1) at(h.line, `heading level skipped (h${prev.level} → h${h.level})`);
    if (prev && h.level > prev.level && prev.level >= 2) {
      const between = lines.slice(prev.line, h.line - 1).filter((l) => l.trim()).length;
      if (between === 0) at(h.line, `bumping heads: "${prev.text}" has no text before its subheading`);
    }
    if (h.level >= 3) {                                     // single subsection under an h2+
      const parentIdx = headings.slice(0, i).map((x) => x.level).lastIndexOf(h.level - 1);
      if (parentIdx >= 0) {
        const siblings = []; for (let j = parentIdx + 1; j < headings.length && headings[j].level >= h.level; j++) if (headings[j].level === h.level) siblings.push(j);
        if (siblings.length === 1 && siblings[0] === i) at(h.line, `single subsection under "${headings[parentIdx].text}" (use two or more, or none)`);
      }
    }
  });
  const alerts = []; lines.forEach((l, i) => { if (/^>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/.test(l)) alerts.push(i); });
  if (alerts.length > 2) at(alerts[2] + 1, `more than two alerts (${alerts.length})`);
  for (let k = 1; k < alerts.length; k++) {
    const gap = lines.slice(alerts[k - 1] + 1, alerts[k]).filter((l) => l.trim() && !l.startsWith('>')).length;
    if (gap === 0) at(alerts[k] + 1, 'consecutive alerts');
  }
  let fence = false;
  lines.forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) { fence = !fence; return; }
    if (fence) return;
    if (/\b(click here|see above|see below|shown above|shown below|the link below|the link above)\b/i.test(l.replaceAll(/`[^`]*`/g, ''))) at(i + 1, 'directional/vague link text (MDN accessible language)');
    for (const m of l.replaceAll(/`[^`]*`/g, '').matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
      const target = m[1];
      if (/^[a-z]+:/i.test(target) || target.startsWith('/')) continue;   // external and site-root links: not checked offline
      const [p0, anchor] = target.split('#');
      const dest = p0 ? path.resolve(path.dirname(file), decodeURI(p0)) : file;
      if (!fs.existsSync(dest)) { at(i + 1, `broken link ${target}`); continue; }
      if (anchor && dest.endsWith('.md') && !anchorsOf(dest).has(anchor)) at(i + 1, `missing anchor #${anchor} in ${dest === path.resolve(file) ? 'this file' : path.relative(path.dirname(file), dest)}`);
    }
  });
  return p;
}

export function lintPaths(paths) {
  const files = [];
  const walk = (x) => { const s = fs.statSync(x); if (s.isDirectory()) { for (const e of fs.readdirSync(x)) if (!['node_modules', '.cache', 'fixtures'].includes(e)) walk(path.join(x, e)); } else if (x.endsWith('.md')) files.push(x); };
  paths.forEach(walk);
  return { files, problems: files.flatMap(lintFile) };
}

if (process.argv[1] === new URL(import.meta.url).pathname && process.argv[2]) {
  const { files, problems } = lintPaths(process.argv.slice(2));
  console.log(problems.join('\n') || `OK: ${files.length} files`);
  process.exit(problems.length ? 1 : 0);
}

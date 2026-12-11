// Licence gate: every shipped /vendor or /models file is listed in THIRD_PARTY_NOTICES.md with the
// Apache-2.0 §4 essentials, and the licence text it points to is shipped in full.
import fs from 'node:fs';
import path from 'node:path';

export function checkNotices(publicDir, { expected = {} } = {}) {
  const problems = [];
  const noticesPath = path.join(publicDir, 'THIRD_PARTY_NOTICES.md');
  if (!fs.existsSync(noticesPath)) return ['THIRD_PARTY_NOTICES.md is missing'];
  const rows = fs.readFileSync(noticesPath, 'utf8').split('\n').filter((l) => /^\|\s*`\//.test(l))
    .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  const byFile = new Map(rows.map((r) => [r[0].replaceAll('`', ''), r]));
  const shipped = ['vendor', 'models'].flatMap((d) => {
    const dir = path.join(publicDir, d);
    return fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => `/${d}/${f}`) : [];
  });
  for (const f of [...shipped, ...Object.keys(expected)]) {
    const r = byFile.get(f);
    if (!r) { problems.push(`${f}: not listed in THIRD_PARTY_NOTICES.md`); continue; }
    const [, component, version, licence, textLink, source, modified] = r;
    if (!component || !version || !licence || !source || !modified) problems.push(`${f}: incomplete row`);
    if (!f.includes(version)) problems.push(`${f}: version ${version} is not in the file name`);
    if (!/^(no|yes: .+)$/.test(modified)) problems.push(`${f}: 'Modified' must be "no" or "yes: <what changed>" (Apache-2.0 §4b)`);
    const exp = expected[f];
    if (exp && exp.licence !== licence) problems.push(`${f}: notices say ${licence}, package declares ${exp.licence}`);
    if (exp && exp.version !== version) problems.push(`${f}: notices say ${version}, package is ${exp.version}`);
    const link = /\((\/[^)]+)\)/.exec(textLink)?.[1];
    const text = link && path.join(publicDir, link);
    if (!text || !fs.existsSync(text)) { problems.push(`${f}: licence text ${link ?? '(none)'} is not shipped (Apache-2.0 §4a)`); continue; }
    const body = fs.readFileSync(text, 'utf8');
    if (licence === 'Apache-2.0' && !(body.includes('Apache License') && body.includes('Version 2.0, January 2004') && body.includes('END OF TERMS AND CONDITIONS')))
      problems.push(`${f}: ${link} is not the full Apache-2.0 text`);
  }
  return problems;
}

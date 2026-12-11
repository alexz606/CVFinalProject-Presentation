// Apply a Netlify `_headers` file locally, using Netlify's own parser (@netlify/headers-parser).
// Every rule whose path matches is applied in file order; a later value for the same header replaces an
// earlier one. (Netlify's CDN behaviour for overlapping rules is [verify]; our _headers avoids overlaps
// for CSP, so the result is the same either way.)
import { parseAllHeaders } from '@netlify/headers-parser';

export async function headersFromNetlifyFile(headersFile) {
  const { headers, errors } = await parseAllHeaders({ headersFiles: [headersFile], minimal: false });
  if (errors.length) throw new Error(errors.map((e) => e.message).join('\n'));
  return (urlPath) => Object.assign({}, ...headers.filter((h) => h.forRegExp.test(urlPath)).map((h) => h.values));
}

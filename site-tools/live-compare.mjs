// live-compare.mjs: every page of a deployed site against the local build in dist/. Ported from HEKA's tools/live-compare.mjs.
//   node site-tools/live-compare.mjs <https://deployed-url> [--site <repo dir>]
//   The URL is required unless the site's astro.config.mjs has a `site:`, which is then the default (usually NOT what you want before DNS: pass the preview URL).
// Confirms a deploy served exactly what `npm run build` produced here (same content, same markup). Exit 1 if any page differs or cannot be fetched,
// 2 if there is no dist/ or no URL. Only index.html pages are compared (the 404 and non-page files are not).
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { parseArgs, siteAndDist, readSiteUrl, listPages } = require('./lib/site.cjs');

const args = parseArgs(process.argv.slice(2), ['site']);
const { site, dist } = siteAndDist(args);
const given = args._.find((a) => /^https?:\/\//.test(a));
const base = (given || readSiteUrl(site) || '').replace(/\/+$/, '');
if (!base) { console.error('live-compare: pass the deployed URL, e.g. node live-compare.mjs https://my-site.vercel.app'); process.exit(2); }
if (!given) console.log(`note: no URL given, comparing against the astro \`site\` (${base})`);

const pages = [...listPages(dist)].filter(([u]) => u !== '/404/');
let same = 0; const diff = [];
for (const [url, file] of pages) {
  let live;
  try {
    const r = await fetch(base + url, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) { diff.push(`${base + url}  (HTTP ${r.status})`); continue; }
    live = await r.text();
  } catch (e) { diff.push(`${base + url}  (${e.cause?.code || e.name})`); continue; }
  if (live === fs.readFileSync(file, 'utf8')) same++; else diff.push(base + url);
}
console.log(`${pages.length} pages: ${same} identical to the local build, ${diff.length} differ or failed`);
diff.slice(0, 10).forEach((d) => console.log('  ' + d));
process.exitCode = diff.length ? 1 : 0; // not process.exit(): let fetch's sockets close first (an early exit trips a libuv assertion on Windows)

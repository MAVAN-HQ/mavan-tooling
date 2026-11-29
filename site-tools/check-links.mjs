// check-links.mjs: every internal href/src/srcset in dist must resolve to a built file. Ported from HEKA's tools/check-links.mjs.
//   node site-tools/check-links.mjs [--site <repo dir>]        (run after `npm run build`; exit 1 on any problem, 2 if there is no dist/)
// Internal links are page paths, never full URLs: an <a>/<link>/<img> in the body that points at this site's own domain (the astro `site`) or any
// *.vercel.app preview would break or leak across the DNS cutover. Share-intent URLs (facebook/threads/mailto) legitimately carry the absolute page URL
// as a query value and are not links to the site, so only attributes that START with the origin count. A Google-search wrapper around an own-domain URL
// is flagged too. Links inside <script> blocks are ignored.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { parseArgs, siteAndDist, readSiteUrl } = require('./lib/site.cjs');

const args = parseArgs(process.argv.slice(2), ['site']);
const { site, dist: DIST } = siteAndDist(args);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const html = walk(DIST).filter((f) => f.endsWith('.html')); const seen = new Map(); let bad = 0;
const exists = (u) => {
  const p = decodeURIComponent(u.split(/[?#]/)[0]); if (!p) return true;
  const f = path.join(DIST, p);
  return (fs.existsSync(f) && (!fs.statSync(f).isDirectory() || fs.existsSync(path.join(f, 'index.html')))) || fs.existsSync(f + '.html');
};
for (const f of html) {
  const s = fs.readFileSync(f, 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  const urls = [...s.matchAll(/(?:href|src)="(\/[^"#]*[^"]*)"/g)].map((m) => m[1])
    .concat([...s.matchAll(/srcset="([^"]+)"/g)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(/\s+/)[0])).filter((u) => u.startsWith('/')));
  for (const u of urls) {
    if (u.startsWith('//')) continue;
    const k = u.split(/[?#]/)[0];
    if (!seen.has(k)) seen.set(k, exists(k));
    if (!seen.get(k)) { bad++; console.log('BROKEN', path.relative(DIST, f), u); seen.set(k, true); }
  }
}
const ORIGIN = readSiteUrl(site);
if (!ORIGIN) console.log('note: no `site:` in astro.config.mjs, so only *.vercel.app counts as an own-domain link');
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const own = new RegExp(`^(?:${ORIGIN ? esc(ORIGIN) + '|' : ''}https?://[^/]*\\.vercel\\.app)`);
const host = ORIGIN ? new URL(ORIGIN).hostname : null;
const wrapper = host ? new RegExp(`^https://www\\.google\\.com/search\\?q=https?://(?:[^/]*${esc(host.replace(/^www\./, ''))}|[^/]*\\.vercel\\.app)`) : null;
for (const f of html) {
  const s = fs.readFileSync(f, 'utf8'); const i = s.indexOf('<body');
  const body = (i < 0 ? s : s.slice(i)).replace(/<script[\s\S]*?<\/script>/g, '');
  for (const m of body.matchAll(/\b(?:href|src|action)="([^"]*)"/g)) {
    const u = m[1];
    if (own.test(u)) { bad++; console.log('ABSOLUTE OWN-DOMAIN LINK', path.relative(DIST, f), u); }
    else if (wrapper && wrapper.test(u)) { bad++; console.log('GOOGLE-SEARCH WRAPPER AROUND OWN URL (should be a page path)', path.relative(DIST, f), u); }
  }
}
console.log(`${html.length} pages, ${seen.size} unique internal URLs, ${bad} problem(s)`);
process.exit(bad ? 1 : 0);

// canon-audit.cjs <siteRepo> : indexing audit of every built page (the Balance pre-flip check).
//   node predns/canon-audit.cjs ../newera-new
// Per page: exactly one canonical, on https://<productionHost>/<slug>/ (no www, no vercel.app, https, trailing slash); og:url and og:image on the real domain;
// no "vercel.app", old-host, http:// or wp-content leftovers in the HTML; the noindex set is listed so a person can compare it to the sheet.
// Also checks robots.txt (Allow /, Sitemap line, no blanket Disallow) and that the sitemap lists only 200-built, indexable, canonical URLs.
// Exit 1 on any failure. Writes inventory/predns/canon-audit.json.
const fs = require('fs'), path = require('path');
const { createRequire } = require('module'); const { load } = createRequire(path.resolve(process.argv[2]) + '/')('cheerio');
const repo = path.resolve(process.argv[2]); const dist = path.join(repo, 'dist');
const tracking = JSON.parse(fs.readFileSync(path.join(repo, 'src/data/tracking.json'), 'utf8')); const host = tracking.productionHost; const origin = 'https://' + host;
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p, o) : o.push(p); } return o; };
const files = walk(dist); const pages = files.filter((f) => f.endsWith('.html'));
const fails = []; const noindex = []; const canonSet = new Set(); const routeOf = (f) => '/' + path.relative(dist, f).split(path.sep).join('/').replace(/index\.html$/, '').replace(/\.html$/, '/');
for (const f of pages) {
  const route = routeOf(f); const html = fs.readFileSync(f, 'utf8'); const $ = load(html); const isErr = route === '/404/';
  const robots = ($('meta[name="robots"]').attr('content') || '').toLowerCase(); const ni = /noindex/.test(robots); if (ni) noindex.push(route);
  const canons = $('link[rel="canonical"]'); const c = canons.attr('href');
  if (canons.length !== 1 && !isErr) fails.push(`${route}: ${canons.length} canonical tags`);
  if (c) { canonSet.add(c); if (!c.startsWith(origin + '/')) fails.push(`${route}: canonical ${c} is not on ${origin}`); else if (!c.endsWith('/') && !/\.[a-z0-9]+$/.test(c)) fails.push(`${route}: canonical has no trailing slash`); }
  for (const [k, sel] of [['og:url', 'meta[property="og:url"]'], ['og:image', 'meta[property="og:image"]'], ['twitter:image', 'meta[name="twitter:image"]']]) { const v = $(sel).attr('content'); if (v && !v.startsWith(origin)) fails.push(`${route}: ${k} ${v.slice(0, 80)} is not on ${origin}`); }
  const body = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, (m) => m); // schema included on purpose
  const bad = [/vercel\.app/i, /old\.[a-z0-9-]+\.[a-z]+/i, /wp-content\//i, /wp-json/i, /src="http:\/\//i, /href="http:\/\/(?!localhost)/i].map((re) => (body.match(re) || [])[0]).filter(Boolean);
  if (bad.length) fails.push(`${route}: leftover ${[...new Set(bad)].join(', ')}`);
}
const rob = fs.existsSync(path.join(dist, 'robots.txt')) ? fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8') : '';
if (!rob) fails.push('robots.txt missing'); else { if (/^disallow:\s*\/\s*$/im.test(rob)) fails.push('robots.txt blocks everything'); if (!/^sitemap:\s*https:\/\/[^/]*\/\S+/im.test(rob)) fails.push('robots.txt has no Sitemap line'); else if (!new RegExp('^sitemap:\\s*' + origin.replace(/\./g, '\\.'), 'im').test(rob)) fails.push('robots.txt Sitemap is not on the real domain'); }
let smN = 0; const sm = files.filter((f) => /sitemap-\d+\.xml$/.test(f));
for (const f of sm) for (const m of fs.readFileSync(f, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) { smN++; const u = m[1]; if (!u.startsWith(origin + '/')) { fails.push(`sitemap: ${u} not on ${origin}`); continue; } const r = u.slice(origin.length); if (noindex.includes(r)) fails.push(`sitemap lists a noindex page: ${r}`); if (!canonSet.has(u)) fails.push(`sitemap URL is nobody's canonical: ${u}`); const p = path.join(dist, r, 'index.html'); if (!fs.existsSync(p) && !fs.existsSync(path.join(dist, r))) fails.push(`sitemap lists an unbuilt page: ${r}`); }
fs.mkdirSync(path.join(repo, 'inventory/predns'), { recursive: true });
fs.writeFileSync(path.join(repo, 'inventory/predns/canon-audit.json'), JSON.stringify({ ranAt: new Date().toISOString(), pages: pages.length, canonicals: canonSet.size, sitemapUrls: smN, noindex, fails }, null, 1));
console.log(`${path.basename(repo)}: ${pages.length} pages, ${canonSet.size} canonicals, ${smN} sitemap URLs, ${noindex.length} noindex pages, ${fails.length} failures`); console.log('  noindex: ' + noindex.join(' ')); fails.slice(0, 30).forEach((x) => console.log('  FAIL ' + x)); process.exit(fails.length ? 1 : 0);

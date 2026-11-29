// seo-check.mjs: the site-audit checks Semrush runs, done on the built site before launch. Ported from HEKA's tools/seo-check.mjs.
//   node site-tools/seo-check.mjs [--site <repo dir>] [--external] [--strict]      (run after `npm run build`)
//   --external  also HEAD-checks every external link (about 1-2 min)
//   --strict    exit 1 if any check flags something (default: report only, exit 0)
// Reports: pages without exactly one H1, long/short titles and descriptions, duplicate titles, links with no anchor text, internal links that hit a redirect
// (rules in the site's vercel.json), orphaned pages (in the sitemap, no internal link to them), low text-to-HTML ratio, pages with only one inbound link,
// images without an alt attribute, and (with --external) broken external links.
// Pages with a noindex robots meta and the 404 are not held to the title, description, H1 and ratio rules.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { parseArgs, siteAndDist, readSiteUrl, listPages, sitemapPaths } = require('./lib/site.cjs');
const resolve = require('./lib/resolve.cjs');

const args = parseArgs(process.argv.slice(2), ['site']);
const { site: root, dist } = siteAndDist(args);
const cheerio = resolve.cheerio(root);
const siteUrl = readSiteUrl(root);
if (!siteUrl) { console.error('seo-check: could not read `site:` from astro.config.mjs in ' + root); process.exit(2); }
const siteHost = new URL(siteUrl).hostname;

let redirects = new Set();
const vj = path.join(root, 'vercel.json');
if (fs.existsSync(vj)) {
  const vercel = JSON.parse(fs.readFileSync(vj, 'utf8'));
  redirects = new Set((vercel.redirects || []).filter((r) => !r.has && !/[:(*]/.test(r.source)).map((r) => r.source.replace(/\/?$/, '/')));
}

const pages = listPages(dist);
const { paths: sitemap } = sitemapPaths(dist, siteUrl);
const out = { h1: [], title: [], desc: [], dupTitle: [], noAnchor: [], toRedirect: [], ratio: [], noAlt: [] };
const inbound = new Map(); const external = new Map(); const titles = new Map();

for (const [url, file] of pages) {
  const html = fs.readFileSync(file, 'utf8'); const $ = cheerio.load(html);
  const robots = $('meta[name=robots]').attr('content') || ''; const indexable = !/noindex/.test(robots) && url !== '/404/';
  const h1 = $('h1').length; if (indexable && h1 !== 1) out.h1.push(`${url}: ${h1} H1`);
  const t = $('title').text().trim(); const d = $('meta[name=description]').attr('content') || '';
  if (indexable && (t.length > 60 || t.length < 15)) out.title.push(`${url}: ${t.length} chars "${t}"`);
  if (indexable && (d.length > 160 || d.length < 70)) out.desc.push(`${url}: ${d.length} chars`);
  if (indexable) titles.set(t, [...(titles.get(t) || []), url]);
  const text = $('body').clone().find('script,style,svg,noscript').remove().end().text().replace(/\s+/g, ' ').trim().length;
  if (indexable && text / html.length < 0.1) out.ratio.push(`${url}: ${(100 * text / html.length).toFixed(1)}% text (${text} chars of ${html.length})`);
  $('img').each((_, e) => { if ($(e).attr('alt') === undefined) out.noAlt.push(`${url}: ${$(e).attr('src')}`); });
  $('a[href]').each((_, e) => {
    const a = $(e); const href = a.attr('href').trim();
    const label = (a.text() + (a.attr('aria-label') || '') + (a.attr('title') || '') + a.find('img[alt]').map((_, i) => $(i).attr('alt')).get().join('')).trim();
    if (!label) out.noAnchor.push(`${url}: ${href}`);
    if (/^(mailto:|tel:|sms:|#|javascript:)/.test(href)) return;
    let u; try { u = new URL(href, siteUrl + url); } catch { return; }
    if (u.origin === siteUrl || u.hostname === siteHost) {
      let p = u.pathname; if (!p.endsWith('/') && !/\.[a-z0-9]+$/i.test(p)) p += '/';
      if (p !== url) inbound.set(p, new Set([...(inbound.get(p) || []), url]));
      if (redirects.has(p)) out.toRedirect.push(`${url}: ${href} (redirects)`);
    } else if (/^https?:/.test(u.href)) external.set(u.href, [...(external.get(u.href) || []), url]);
  });
}
for (const [t, us] of titles) if (us.length > 1) out.dupTitle.push(`"${t}": ${us.join(', ')}`);
const orphans = sitemap.filter((u) => !inbound.has(u) && u !== '/');
const oneLink = sitemap.filter((u) => u !== '/' && inbound.get(u)?.size === 1);

let flagged = 0;
const show = (name, arr, note = '') => {
  const n = new Set(arr).size; if (n) flagged++;
  console.log(`\n${n ? 'FLAG' : 'ok  '} ${name} (${n}) ${note}`);
  for (const x of [...new Set(arr)].slice(0, 25)) console.log('   ' + x);
};
console.log(`${pages.size} built pages, ${sitemap.length} in the sitemap, ${external.size} unique external links`);
if (!sitemap.length) console.log('note: no sitemap found in dist/, so the orphan checks have nothing to compare against');
show('pages without exactly one H1', out.h1);
show('titles over 60 or under 15 chars', out.title, '(Semrush notice; check, not always wrong)');
show('meta descriptions outside 70-160 chars', out.desc);
show('duplicate titles', out.dupTitle);
show('links with no anchor text', out.noAnchor);
show('internal links that point at a redirect', out.toRedirect);
show('sitemap pages nothing links to (orphans)', orphans);
show('sitemap pages with only one inbound link', oneLink);
show('low text-to-HTML ratio (<10%)', out.ratio);
show('images with no alt attribute', out.noAlt);

if (args.external) {
  const bad = []; const urls = [...external.keys()]; let i = 0;
  const check = async (u) => {
    for (const m of ['HEAD', 'GET']) {
      try {
        const r = await fetch(u, { method: m, redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; mavan-site-tools-link-check)' } });
        if (r.status < 400) return;
        if (m === 'GET' || ![403, 405, 400, 404].includes(r.status)) { bad.push(`${r.status} ${u}  <- ${external.get(u)[0]}`); return; }
      } catch (e) { if (m === 'GET') bad.push(`ERR ${u} (${e.cause?.code || e.name})  <- ${external.get(u)[0]}`); }
    }
  };
  await Promise.all(Array.from({ length: 8 }, async () => { while (i < urls.length) await check(urls[i++]); }));
  show('external links that fail', bad, '(403/999 from LinkedIn/Instagram etc. are bot blocks, not broken)');
}
console.log(`\n${flagged} of the checks flagged something${args.strict ? '' : ' (report only; pass --strict to fail on flags)'}`);
process.exitCode = args.strict && flagged ? 1 : 0; // not process.exit(): let fetch's sockets close first

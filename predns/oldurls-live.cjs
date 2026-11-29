// oldurls-live.cjs <siteRepo> <https://deployed-host> [--extra file.txt] : does EVERY old live URL land on a 200 in at most one redirect?
//   node predns/oldurls-live.cjs ../newera-new https://newera-new.vercel.app
// Reads the old site's sitemap(s) from https://<productionHost> (robots.txt Sitemap lines, falling back to /sitemap_index.xml, /wp-sitemap.xml, /sitemap.xml),
// plus any extra URLs (Search Console top pages, backlink export: one URL or path per line). Each URL's PATH is requested on the deployed host.
// PASS = 200, or exactly one redirect to a 200. FAIL = 404, a chain of 2+ hops, a loop, or a 5xx. Read-only on the live site (sitemap fetch only).
const fs = require('fs'), path = require('path');
const repo = path.resolve(process.argv[2]); const host = process.argv[3].replace(/\/$/, '');
const extraFile = process.argv.includes('--extra') ? process.argv[process.argv.indexOf('--extra') + 1] : null;
const tracking = JSON.parse(fs.readFileSync(path.join(repo, 'src/data/tracking.json'), 'utf8')); const live = 'https://' + tracking.productionHost;
const UA = 'Mozilla/5.0 old-url-sweep';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = async (u) => { for (let i = 0; i < 4; i++) { const r = await fetch(u, { headers: { 'user-agent': UA }, redirect: 'follow' }); if (r.status === 429) { await sleep(3000 * 2 ** i); continue; } return r.status === 200 ? r.text() : null; } return null; };
const locs = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
(async () => {
  let maps = []; const robots = await text(live + '/robots.txt'); if (robots) maps = [...robots.matchAll(/^sitemap:\s*(\S+)/gim)].map((m) => m[1]);
  if (!maps.length) maps = ['/sitemap_index.xml', '/wp-sitemap.xml', '/sitemap.xml'].map((p) => live + p);
  const urls = new Set(); const seen = new Set(); const queue = [...maps]; let used = [];
  while (queue.length) { const m = queue.shift(); if (seen.has(m)) continue; seen.add(m); const x = await text(m); if (!x) continue; used.push(m); const l = locs(x); for (const u of l) (/\.xml(\?|$)/i.test(u) ? queue.push(u) : urls.add(u)); await sleep(300); }
  if (extraFile) for (const l of fs.readFileSync(extraFile, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) urls.add(l.startsWith('http') ? l : live + l);
  const paths = [...new Set([...urls].map((u) => { try { const x = new URL(u); return x.pathname + x.search; } catch { return null; } }).filter(Boolean))];
  console.log(`old sitemap(s): ${used.join(', ') || 'NONE FOUND'}; ${paths.length} distinct old URLs`);
  const fails = []; let direct = 0, one = 0; let i = 0;
  const get = async (p) => { for (let a = 0; a < 3; a++) { const r = await fetch(host + p, { redirect: 'manual', headers: { 'user-agent': UA } }); if (r.status === 403 || r.status === 429) { await sleep(2000 * (a + 1)); continue; } return { s: r.status, loc: r.headers.get('location') }; } return { s: 429, loc: null }; };
  const norm = (loc) => { if (!loc) return null; try { const u = new URL(loc, host); return u.host === new URL(host).host || u.host === tracking.productionHost || u.host === 'www.' + tracking.productionHost ? u.pathname + u.search : null; } catch { return null; } };
  await Promise.all(Array.from({ length: 3 }, async () => { while (i < paths.length) { const p = paths[i++]; try { const a = await get(p);
    if (a.s === 200) { direct++; } else if ([301, 302, 307, 308].includes(a.s)) { const t = norm(a.loc); if (!t) { fails.push(`${p} redirects off-site to ${a.loc}`); } else { const b = await get(t); if (b.s === 200) one++; else if ([301, 302, 307, 308].includes(b.s)) fails.push(`${p} -> ${t} -> ${norm(b.loc) || b.loc} (chain of 2+ hops)`); else fails.push(`${p} -> ${t} answers ${b.s}`); } } else fails.push(`${p} answers ${a.s}`); } catch (e) { fails.push(`${p} error ${e.message}`); } await sleep(100); } }));
  console.log(`${direct} direct 200, ${one} via one redirect, ${fails.length} failures`); fails.slice(0, 60).forEach((f) => console.log('  FAIL ' + f));
  fs.mkdirSync(path.join(repo, 'inventory/predns'), { recursive: true }); fs.writeFileSync(path.join(repo, 'inventory/predns/oldurls-live.json'), JSON.stringify({ host, ranAt: new Date().toISOString(), sitemaps: used, total: paths.length, direct, oneHop: one, fails }, null, 1));
  process.exit(fails.length ? 1 : 0);
})();

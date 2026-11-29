// image-parity.cjs <siteRepo> [--limit N] : does every content image on an old live page appear on its new page?
//   node predns/image-parity.cjs ../artistry-new
// Fetches each built route's live twin (https://<productionHost><route>), lists its content images, matches them to the images on the built page by
// perceptual hash (dHash, so renamed / resized / recompressed files still match), and classifies every live image:
//   MATCHED  = a visually matching image is on the same new page
//   MOVED    = not on that page, but on another page of the new site
//   MISSING  = nowhere on the new site (a real gap unless it is a logo/icon/decoration)
// Read-only on both sites. Writes <repo>/inventory/predns/image-parity.{json,md}. Chrome images that appear on most live pages are checked once.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { createRequire } = require('module');
const repo = path.resolve(process.argv[2]);
const limit = Number((process.argv.find((a, i) => process.argv[i - 1] === '--limit')) || 0);
const rq = (m) => { for (const base of [repo + '/', 'D:/Claude Code Projects/Artis/', 'D:/Claude Code Projects/migration-tools/']) { try { return createRequire(base)(m); } catch { /* next */ } } throw new Error('cannot resolve ' + m); };
const sharp = rq('sharp'), { load } = rq('cheerio');
const dist = path.join(repo, 'dist');
const tracking = JSON.parse(fs.readFileSync(path.join(repo, 'src/data/tracking.json'), 'utf8'));
const host = tracking.productionHost; const base = 'https://' + host;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
const cacheFile = path.join(process.env.IMG_CACHE || path.join(repo, 'inventory/predns'), '.image-parity-cache.json');
const cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : {};
const saveCache = () => fs.writeFileSync(cacheFile, JSON.stringify(cache));

const dhash = async (buf) => { const { data } = await sharp(buf, { animated: false }).greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true }); let b = ''; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) b += data[y * 9 + x] > data[y * 9 + x + 1] ? '1' : '0'; return BigInt('0b' + b); };
const ham = (a, b) => { let x = a ^ b, n = 0; while (x) { n += Number(x & 1n); x >>= 1n; } return n; };
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p, o) : o.push(p); } return o; };
const pool = async (items, n, fn) => { let i = 0; const out = new Array(items.length); await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k], k); } catch (e) { out[k] = { error: String(e.message || e) }; } } })); return out; };

const IMG = /\.(jpe?g|png|webp|avif|gif)(\?|$)/i;
const liveImages = ($, pageUrl) => {
  const urls = new Set(); const add = (u) => { if (!u) return; u = u.trim().replace(/&amp;/g, '&'); if (/^data:/.test(u)) return; try { const a = new URL(u, pageUrl).href; if (IMG.test(a)) urls.add(a); } catch { /* skip */ } };
  const srcset = (s) => (s || '').split(',').map((x) => x.trim().split(/\s+/)[0]).filter(Boolean);
  $('img').each((_, e) => { const $e = $(e); ['src', 'data-src', 'data-lazy-src', 'data-lazy', 'data-original'].forEach((k) => add($e.attr(k))); ['srcset', 'data-srcset', 'data-lazy-srcset'].forEach((k) => srcset($e.attr(k)).forEach(add)); });
  $('source').each((_, e) => { srcset($(e).attr('srcset') || $(e).attr('data-srcset')).forEach(add); });
  $('[style*="url("]').each((_, e) => { for (const m of ($(e).attr('style') || '').matchAll(/url\(([^)]+)\)/g)) add(m[1].replace(/['"]/g, '')); });
  $('[data-settings]').each((_, e) => { for (const m of ($(e).attr('data-settings') || '').matchAll(/"url":"([^"]+)"/g)) add(m[1].replace(/\\\//g, '/')); });
  $('video[poster]').each((_, e) => add($(e).attr('poster')));
  // drop the head/meta images and tracking junk; keep uploads and content
  return [...urls].filter((u) => !/gravatar|emoji|wp-includes|facebook\.com\/tr|googletagmanager|doubleclick|pixel/i.test(u));
};
const builtImages = ($, pagePath) => {
  const urls = new Set(); const add = (u) => { if (!u || /^data:/.test(u)) return; const p = u.split(/[?#]/)[0]; if (IMG.test(p) && p.startsWith('/')) urls.add(p); };
  const srcset = (s) => (s || '').split(',').map((x) => x.trim().split(/\s+/)[0]).filter(Boolean);
  $('img').each((_, e) => { add($(e).attr('src')); srcset($(e).attr('srcset')).forEach(add); });
  $('source').each((_, e) => srcset($(e).attr('srcset')).forEach(add));
  $('[style*="url("]').each((_, e) => { for (const m of ($(e).attr('style') || '').matchAll(/url\(([^)]+)\)/g)) add(m[1].replace(/['"]/g, '')); });
  $('video[poster]').each((_, e) => add($(e).attr('poster')));
  return [...urls];
};

(async () => {
  // 1. built pages and their image hashes
  const htmlFiles = walk(dist).filter((f) => f.endsWith('index.html') || f.endsWith('.html'));
  let routes = htmlFiles.map((f) => ({ f, route: '/' + path.relative(dist, f).split(path.sep).join('/').replace(/index\.html$/, '').replace(/\.html$/, '/') })).filter((r) => r.route !== '/404/');
  if (limit) routes = routes.slice(0, limit);
  const builtHash = new Map(); // dist path -> bigint|null
  const hashBuilt = async (p) => { if (builtHash.has(p)) return builtHash.get(p); const fp = path.join(dist, p); let h = null; try { if (fs.existsSync(fp)) h = await dhash(fs.readFileSync(fp)); } catch { /* unreadable */ } builtHash.set(p, h); return h; };
  const built = {}; // route -> [{path,hash}]
  for (const r of routes) { const $ = load(fs.readFileSync(r.f, 'utf8')); const list = []; for (const p of builtImages($, r.route)) { list.push({ p, h: await hashBuilt(p) }); } built[r.route] = list; }
  console.log(`built: ${routes.length} pages, ${builtHash.size} distinct image files hashed`);
  const allBuilt = [...builtHash.values()].filter((h) => h !== null);

  // 2. live pages
  const liveByRoute = {}; let n404 = 0, fail = 0;
  await pool(routes, 5, async (r) => {
    let html = null; try { const res = await fetch(base + r.route, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(45000) }); if (res.status === 200) html = await res.text(); else n404++; } catch { fail++; }
    if (!html) return; const $ = load(html); $('script,noscript,template').each((_, e) => { /* keep noscript images out: lazy-load duplicates */ $(e).remove(); });
    liveByRoute[r.route] = liveImages($, base + r.route);
  });
  console.log(`live: ${Object.keys(liveByRoute).length} pages fetched, ${n404} not on live (new pages), ${fail} failed`);

  // 3. hash the live images (cached)
  // one download per picture: the live pages list the same photo at several sizes (-WxH); fetch only the best candidate per picture
  const keyOf = (u) => u.split('?')[0].replace(/-\d+x\d+(\.[a-z0-9]+)$/i, '$1');
  const dimsOf = (u) => { const m = u.split('?')[0].match(/-(\d+)x(\d+)\.[a-z0-9]+$/i); return m ? Number(m[1]) * Number(m[2]) : Infinity; };
  const canon = new Map(); for (const u of new Set(Object.values(liveByRoute).flat())) { const k = keyOf(u); if (!canon.has(k) || dimsOf(u) > dimsOf(canon.get(k))) canon.set(k, u); }
  const toGet = [...canon.values()].filter((u) => cache[u] === undefined || cache[u].s === 429 || (typeof cache[u].s === 'string'));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let dl = 0; await pool(toGet, 2, async (u) => {
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        const res = await fetch(u, { headers: { 'user-agent': UA, referer: base + '/' }, signal: AbortSignal.timeout(60000) });
        if (res.status === 429 || res.status === 503) { await sleep(Math.min(60000, (Number(res.headers.get('retry-after')) || 0) * 1000 || 3000 * 2 ** attempt)); continue; }
        if (res.status !== 200) { cache[u] = { s: res.status }; return; }
        const buf = Buffer.from(await res.arrayBuffer()); const m = await sharp(buf).metadata(); cache[u] = { h: String(await dhash(buf)), w: m.width, ht: m.height, b: buf.length }; dl++; if (dl % 50 === 0) saveCache(); await sleep(250); return;
      } catch (e) { if (attempt === 5) { cache[u] = { s: 'err ' + String(e.message).slice(0, 40) }; return; } await sleep(2000); }
    }
    cache[u] = { s: 'rate-limited' };
  }); saveCache();
  const allLive = [...canon.values()];
  console.log(`live images: ${allLive.length} distinct pictures, ${dl} newly downloaded, ${allLive.filter((u) => cache[u] && cache[u].s).length} unreadable`);

  // 4. classify
  const T = 16, T2 = 22; // dHash distance that counts as the same picture
  const nPages = Object.keys(liveByRoute).length; const freq = new Map(); for (const l of Object.values(liveByRoute)) for (const u of new Set(l.map(keyOf))) freq.set(u, (freq.get(u) || 0) + 1);
  const rows = []; const stat = { MATCHED: 0, POSSIBLE: 0, MOVED: 0, MISSING: 0, CHROME_MISSING: 0, SMALL: 0, UNREADABLE: 0 };
  const near = (h, list) => { let best = 99; for (const x of list) { const d = ham(h, x); if (d < best) best = d; if (best === 0) break; } return best; };
  const siteWideHashes = allBuilt;
  for (const [route, urls] of Object.entries(liveByRoute)) {
    const pageHashes = (built[route] || []).map((x) => x.h).filter((h) => h !== null);
    const groups = new Map(); for (const u of new Set(urls)) { const k = keyOf(u); groups.set(k, { u: canon.get(k), px: 0 }); }
    for (const { u } of groups.values()) {
      const c = cache[u]; if (!c || c.s) { stat.UNREADABLE++; continue; } if (c.w && c.ht && (c.w < 80 || c.ht < 80)) { stat.SMALL++; continue; }
      const h = BigInt(c.h); const onPage = pageHashes.length ? near(h, pageHashes) : 99;
      if (onPage <= T) { stat.MATCHED++; continue; } if (onPage <= T2) { stat.POSSIBLE++; rows.push({ route, url: u, w: c.w, h: c.ht, status: 'POSSIBLE', distance: onPage }); continue; }
      const anywhere = near(h, siteWideHashes); const chrome = (freq.get(keyOf(u)) || 0) >= Math.max(5, nPages * 0.4);
      if (anywhere <= T) { stat.MOVED++; rows.push({ route, url: u, w: c.w, h: c.ht, status: 'MOVED', chrome }); }
      else { stat[chrome ? 'CHROME_MISSING' : 'MISSING']++; rows.push({ route, url: u, w: c.w, h: c.ht, status: chrome ? 'CHROME_MISSING' : 'MISSING', chrome, bestDistance: anywhere }); }
    }
  }
  const out = path.join(repo, 'inventory/predns'); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'image-parity.json'), JSON.stringify({ site: path.basename(repo), ranAt: new Date().toISOString(), threshold: T, pagesCompared: nPages, newPagesNotOnLive: n404, stat, rows }, null, 1));
  const miss = rows.filter((r) => r.status === 'MISSING'); const byUrl = new Map(); for (const r of miss) { (byUrl.get(r.url) || byUrl.set(r.url, { w: r.w, h: r.h, pages: [] }).get(r.url)).pages.push(r.route); }
  const md = [`# Image parity: ${path.basename(repo)}`, '', `${nPages} pages compared (${n404} built pages have no live twin). Threshold: dHash distance <= ${T}.`, '', `| Result | Count |`, `|---|---|`, ...Object.entries(stat).map(([k, v]) => `| ${k} | ${v} |`), '', `## MISSING (${byUrl.size} distinct images, on ${miss.length} page slots)`, '', ...[...byUrl.entries()].sort((a, b) => b[1].pages.length - a[1].pages.length).map(([u, v]) => `- ${u} (${v.w}x${v.h}) on ${v.pages.length} page(s): ${v.pages.slice(0, 4).join(', ')}`)];
  fs.writeFileSync(path.join(out, 'image-parity.md'), md.join('\n'));
  console.log(JSON.stringify(stat)); console.log(`distinct MISSING images: ${byUrl.size}`);
})().catch((e) => { console.error(e); process.exit(1); });

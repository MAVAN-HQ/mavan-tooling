// dupe-images.cjs <siteRepo> [--include-chrome] : finds the SAME photo shown more than once on one page (the same picture at any size, by perceptual hash).
//   node predns/dupe-images.cjs ../newera-new
// Only visible content photos count: logos, icons and SVGs are ignored, hidden elements are ignored, and the header/footer are left out unless --include-chrome.
// Reports each page with a repeated photo, the two places it appears (section ids/headings) and how far apart they are, nearest pairs first. Exit 1 if any are found.
const fs = require('fs'), path = require('path'); const { createRequire } = require('module');
const repo = path.resolve(process.argv[2]); const chrome = process.argv.includes('--include-chrome');
const rq = (m) => { for (const base of [repo + '/', 'D:/Claude Code Projects/Artis/', 'D:/Claude Code Projects/migration-tools/']) { try { return createRequire(base)(m); } catch { /* next */ } } throw new Error('cannot resolve ' + m); };
const sharp = rq('sharp'), { load } = rq('cheerio'); const dist = path.join(repo, 'dist');
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p, o) : o.push(p); } return o; };
const cache = new Map();
// a picture's fingerprint: its shape and a 32x32 greyscale thumbnail. Two pictures are "the same photo" when the source file is the same, or the shape matches and the thumbnails differ by under 4 grey levels on average
// (a before-and-after pair of one patient differs by far more than that; the same photo at another size or compression differs by about 1).
const dh = async (file) => { if (cache.has(file)) return cache.get(file); let r = null; try { const m = await sharp(file).metadata(); if (m.width >= 120 && m.height >= 120) { const data = await sharp(file, { animated: false }).greyscale().resize(32, 32, { fit: 'fill' }).raw().toBuffer(); r = { v: data, ar: m.width / m.height }; } } catch { /* unreadable */ } cache.set(file, r); return r; };
const stemOf = (s) => s.split('/').pop().replace(/\.[A-Za-z0-9_-]{6,}(_[A-Za-z0-9]+)?\.(webp|jpe?g|png|avif|gif)$/i, '').replace(/-\d{3,4}\.(webp|jpe?g|png|avif)$/i, '');
const mad = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
const sameImage = (x, y) => stemOf(x.src) === stemOf(y.src) || (Math.abs(x.h.ar / y.h.ar - 1) < 0.03 && mad(x.h.v, y.h.v) < 4);
(async () => {
  const out = []; let pages = 0;
  for (const f of walk(dist).filter((x) => x.endsWith('index.html') || x.endsWith('404.html'))) {
    pages++; const route = '/' + path.relative(dist, f).split(path.sep).join('/').replace(/index\.html$/, '').replace(/\.html$/, '/'); const $ = load(fs.readFileSync(f, 'utf8'));
    const els = $('img').toArray().filter((e) => { const $e = $(e); const src = ($e.attr('src') || '').split('?')[0]; if (!src.startsWith('/') || /\.svg$/i.test(src)) return false; if ($e.closest('[hidden],[aria-hidden="true"],.ba').length) return false; /* a before-and-after slider holds the same face twice on purpose */ if (!chrome && $e.closest('header,footer,nav,[data-site-header]').length) return false; return true; });
    const items = []; for (let i = 0; i < els.length; i++) { const src = ($(els[i]).attr('src') || '').split('?')[0]; const file = path.join(dist, src); if (!fs.existsSync(file)) continue; const h = await dh(file); if (h === null) continue;
      const sec = $(els[i]).closest('section'); items.push({ i, h, src, where: (sec.attr('id') || (sec.find('h1,h2').first().text().replace(/\s+/g, ' ').trim().slice(0, 28)) || 'section') + (sec.length ? '' : '(no section)'), idx: sec.length ? $('main section').index(sec) : -1, order: i }); }
    for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) if (sameImage(items[a], items[b])) out.push({ route, a: items[a].where, b: items[b].where, gap: Math.abs(items[b].idx - items[a].idx), src: items[a].src.split('/').pop().slice(0, 30) });
  }
  out.sort((x, y) => x.gap - y.gap);
  const byPage = new Map(); for (const o of out) (byPage.get(o.route) || byPage.set(o.route, []).get(o.route)).push(o);
  console.log(`${path.basename(repo)}: ${pages} pages, ${byPage.size} with a repeated photo`);
  for (const [r, l] of [...byPage.entries()].slice(0, 40)) console.log(`  ${r}: ${l.map((o) => `"${o.a}" + "${o.b}" (${o.gap} sections apart)`).slice(0, 3).join('; ')}`);
  fs.mkdirSync(path.join(repo, 'inventory/predns'), { recursive: true }); fs.writeFileSync(path.join(repo, 'inventory/predns/dupe-images.json'), JSON.stringify({ ranAt: new Date().toISOString(), pages, repeated: out }, null, 1));
  process.exit(out.length ? 1 : 0);
})();

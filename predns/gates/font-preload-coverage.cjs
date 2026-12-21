#!/usr/bin/env node
/* font-preload-coverage.cjs (PD-272 tightened, Dr. Chow 2026-12-20, Julia post-launch QA): every self-hosted font FACE that
 * draws text in the first screen must be preloaded. PD-272's old check only asked that SOME font preload exist; Dr. Chow
 * preloaded Romie Medium + Outfit Regular, but the /services/ tab buttons are Outfit LIGHT (300): before it arrived the
 * fallback font set them wider, the 7 tabs wrapped to two rows, then snapped back to one, and the service grid below jumped
 * 51px (CLS 0.33 desktop on live; 0.001 after preloading Outfit-Light.woff2). Invisible on a fast local server.
 * For a sample of built pages (home + one page per top-level section) at 1440 and 390 it reads, for every element with its
 * own text inside the first viewport, the computed family / weight / style; maps each to the @font-face rule the browser
 * would pick (same family + style, exact weight, else nearest); and compares the face files with <link rel=preload as=font>.
 * Serves the built dist itself (never a production host).
 *   node font-preload-coverage.cjs <site> [--pages /a/,/b/] [--max 12]   exit 1 when a first-screen face is not preloaded
 *   node font-preload-coverage.cjs --selftest                             proves it fails on a planted missing preload
 */
const fs = require('fs'), os = require('os'), path = require('path'); const { createRequire } = require('module');
const { chromium } = createRequire('D:/Claude Code Projects/migration-tools/')('playwright');
const { serve, pages, refuseProd } = require('./serve-dist.cjs');
const argv = process.argv.slice(2); const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };

function sample(dist, max) {
  const all = pages(dist).filter((u) => !/\/page\/\d+\/$/.test(u));
  const seen = new Map([['/', '/']]);
  for (const u of all) { const seg = u.split('/').filter(Boolean)[0] || ''; const key = seg + '|' + (u.split('/').filter(Boolean).length > 1 ? 'child' : 'top'); if (!seen.has(key)) seen.set(key, u); }
  return [...new Set(seen.values())].filter((u) => all.includes(u) || u === '/').slice(0, max);
}

async function check(base, list) {
  const b = await chromium.launch(); const miss = new Map(); const used = new Map();
  try {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const pg = await b.newPage({ viewport: { width: w, height: h } });
      for (const u of list) {
        await pg.goto(base + u, { waitUntil: 'load', timeout: 60000 }); await pg.evaluate(() => document.fonts.ready);
        const r = await pg.evaluate(() => {
          const faces = [];
          const walk = (rules, href) => { for (const r of rules) { if (r.cssRules && !(r instanceof CSSFontFaceRule)) { try { walk(r.cssRules, href); } catch {} } if (r instanceof CSSFontFaceRule) { const fam = r.style.getPropertyValue('font-family').replace(/["']/g, '').trim().toLowerCase(); const src = (r.style.getPropertyValue('src').match(/url\(\s*["']?([^"')]+)["']?\s*\)/) || [])[1]; if (!src) continue; const wt = (r.style.getPropertyValue('font-weight') || '400').replace('normal', '400').replace('bold', '700').split(/\s+/).map(Number); const st = (r.style.getPropertyValue('font-style') || 'normal').trim(); let abs; try { abs = new URL(src, href || location.href); } catch { continue; } faces.push({ fam, lo: wt[0], hi: wt[1] || wt[0], st, file: abs.origin === location.origin ? abs.pathname : abs.href }); } } };
          for (const sh of document.styleSheets) { try { walk(sh.cssRules, sh.href); } catch {} }
          const pre = new Set([...document.querySelectorAll('link[rel~="preload"][as="font"]')].map((l) => { try { const a = new URL(l.getAttribute('href'), location.href); return a.origin === location.origin ? a.pathname : a.href; } catch { return ''; } }));
          const pick = (fam, wt, st) => { const c = faces.filter((f) => f.fam === fam && (f.st === st || (st === 'normal' && f.st === 'normal'))); if (!c.length) return null; const exact = c.find((f) => wt >= f.lo && wt <= f.hi); if (exact) return exact; return c.sort((a, b2) => Math.abs(a.lo - wt) - Math.abs(b2.lo - wt))[0]; };
          const out = {};
          for (const el of document.body.querySelectorAll('*')) {
            if (!['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG'].includes(el.tagName) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
              const rc = el.getBoundingClientRect(); if (rc.width === 0 || rc.height === 0 || rc.top >= innerHeight || rc.bottom <= 0) continue;
              const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
              for (const famRaw of cs.fontFamily.split(',')) { const fam = famRaw.replace(/["']/g, '').trim().toLowerCase(); const f = pick(fam, +cs.fontWeight || 400, cs.fontStyle); if (!f) continue; const k = f.file; if (!out[k]) out[k] = { face: `${fam} ${f.lo}${f.hi !== f.lo ? '-' + f.hi : ''} ${f.st}`, text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40), pre: pre.has(k) }; break; }
            }
          }
          return out;
        });
        if (process.env.FPC_DEBUG) console.log(u, w, JSON.stringify(r));
        for (const [file, v] of Object.entries(r)) { used.set(file, v.face); if (!v.pre && !/^https?:/.test(file)) { if (!miss.has(file)) miss.set(file, { face: v.face, where: [] }); miss.get(file).where.push(`${u} @${w} "${v.text}"`); } }
      }
      await pg.close();
    }
  } finally { await b.close(); }
  return { miss, used };
}

async function selftest() {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'fpc-')); let fails = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
  const site = (name, preloads) => { const d = path.join(t, name, 'dist'); fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'index.html'), `<!doctype html><html><head>${preloads.map((p) => `<link rel="preload" href="${p}" as="font" type="font/woff2" crossorigin>`).join('')}<style>@font-face{font-family:Brand;font-weight:400;src:url(/f/Brand-Regular.woff2) format("woff2")}@font-face{font-family:Brand;font-weight:300;src:url(/f/Brand-Light.woff2) format("woff2")}body{font-family:Brand,sans-serif}</style></head><body><h1>Regular text</h1><div style="font-weight:300">Light tab</div></body></html>`); return d; };
  for (const [label, pre, expectMiss] of [['only Regular preloaded, Light used above the fold: FAIL', ['/f/Brand-Regular.woff2'], 1], ['both preloaded: PASS', ['/f/Brand-Regular.woff2', '/f/Brand-Light.woff2'], 0]]) {
    const d = site(label.replace(/\W+/g, '-').slice(0, 20), pre); const s = await serve(d);
    try { const r = await check(s.base, ['/']); ok(r.miss.size === expectMiss, `${label} (missing ${r.miss.size})`); } finally { await s.close(); }
  }
  console.log(fails ? `${fails} selftest failure(s)` : 'selftest: all ok'); process.exit(fails ? 1 : 0);
}

(async () => {
  if (argv[0] === '--selftest') return selftest();
  const site = path.resolve(argv[0] || '.'), dist = path.join(site, 'dist'); refuseProd(opt('base'), site);
  if (!fs.existsSync(dist)) { console.log('font-preload-coverage: no dist/ in ' + site + ' (build first)'); process.exit(2); }
  const list = opt('pages') ? opt('pages').split(',') : sample(dist, +opt('max', 12));
  const srv = await serve(dist);
  try {
    const { miss, used } = await check(srv.base, list);
    console.log(`font-preload-coverage: ${list.length} pages x 1440/390; first-screen faces: ${[...used.values()].join(', ') || 'none'}`);
    for (const [file, v] of miss) console.log(`FAIL ${file} (${v.face}) draws first-screen text but is not preloaded, e.g. ${v.where.slice(0, 3).join(' | ')}`);
    console.log(miss.size ? `font-preload-coverage: FAIL ${miss.size} face(s) not preloaded (font-swap layout shift; PD-272)` : 'font-preload-coverage: PASS every first-screen face is preloaded');
    process.exit(miss.size ? 1 : 0);
  } finally { await srv.close(); }
})().catch((e) => { console.error('font-preload-coverage: ERROR ' + e.message); process.exit(2); });

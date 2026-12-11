#!/usr/bin/env node
/* anchor-landing.cjs (PD-213/PD-248 automated, MyWellness 2026-12-11 "some selections don't jump exactly where they
 * should"): clicks every visible same-page link in each sticky in-page menu (down the menu, back up, long jumps) and
 * requires the target section's top to end exactly at the menu's anchor offset: Elementor's data-sticky-anchor for the
 * width (+-3px), or, without one, between the bottom of what is fixed at the top and 60px below it. A link whose target
 * is missing fails too (see dead-anchors.cjs). Desktop and laptop widths (in-page sticky menus are desktop features).
 * Serves the built dist itself (never a production host).
 *   node anchor-landing.cjs <site> [--all] [--max 10] [--widths 1512,1280] [--base http://staging]   exit 1 on any miss
 */
const fs = require('fs'), path = require('path'); const { createRequire } = require('module');
const { chromium } = createRequire('D:/Claude Code Projects/migration-tools/')('playwright');
const { serve, pages, refuseProd } = require('./serve-dist.cjs');
const argv = process.argv.slice(2); const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const site = path.resolve(argv[0] || '.'), dist = path.join(site, 'dist'); refuseProd(opt('base'), site);
const withMenu = pages(dist, (h) => /href="#[^"]+"[^>]*elementor-item-anchor|elementor-item-anchor[^>]*href="#/.test(h) && /data-sticky|elementor-sticky|position:\s*sticky/.test(h));
const max = +opt('max', 10); const list = argv.includes('--all') ? withMenu : withMenu.filter((_, i) => i % Math.max(1, Math.floor(withMenu.length / max)) === 0).slice(0, max);
const WIDTHS = String(opt('widths', '1512,1280')).split(',').map((w) => [+w, +w >= 1440 ? 900 : 800]);
const settle = async (pg) => { let last = -1, same = 0; for (let k = 0; k < 60 && same < 6; k++) { await pg.waitForTimeout(100); const y = await pg.evaluate(() => Math.round(scrollY)); same = y === last ? same + 1 : 0; last = y; } };
(async () => {
  const srv = opt('base') ? { base: opt('base').replace(/\/$/, ''), close: async () => {} } : await serve(dist);
  const b = await chromium.launch(); const bad = []; let clicks = 0;
  for (const u of list) for (const [W, H] of WIDTHS) {
    const pg = await b.newPage({ viewport: { width: W, height: H } });
    try {
      await pg.goto(srv.base + u, { waitUntil: 'load', timeout: 60000 }); await pg.waitForTimeout(3600); await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
      const hrefs = await pg.evaluate(() => { const vis = (e) => [...e.querySelectorAll('a[href^="#"]')].filter((a) => a.offsetParent && a.getAttribute('href').length > 1); const menu = [...document.querySelectorAll('[data-sticky], .elementor-sticky')].filter((e) => e.offsetParent).sort((a, b) => vis(b).length - vis(a).length)[0]; if (!menu || vis(menu).length < 2) return []; window.__menu = menu; return [...new Set([...menu.querySelectorAll('a[href^="#"]')].filter((a) => a.offsetParent && a.getAttribute('href').length > 1).map((a) => a.getAttribute('href')))]; });
      const order = hrefs.length ? [...hrefs, ...[...hrefs].reverse(), hrefs[hrefs.length - 1], hrefs[0]] : [];
      for (const href of order) {
        await pg.evaluate((href) => { const a = [...window.__menu.querySelectorAll('a')].find((x) => x.getAttribute('href') === href && x.offsetParent); a && a.click(); }, href);
        await settle(pg); await pg.waitForTimeout(300); await settle(pg); clicks++;
        const r = await pg.evaluate((href) => {
          const t = document.getElementById(decodeURIComponent(href.slice(1))); if (!t) return { missing: true };
          const m = window.__menu; const dev = innerWidth <= 767 ? 'Mobile' : innerWidth <= 1024 ? 'Tablet' : innerWidth <= 1366 ? 'Laptop' : '';
          const ord = ['', 'Laptop', 'Tablet', 'Mobile']; let anchor = null; for (let i = ord.indexOf(dev); i >= 0 && anchor == null; i--) { const v = m.dataset['stickyAnchor' + ord[i]]; if (v != null) anchor = +v; }
          const fixedBottom = Math.max(0, ...[...document.querySelectorAll('body *')].filter((e) => { const c = getComputedStyle(e); return (c.position === 'fixed' || c.position === 'sticky') && e.getBoundingClientRect().top <= 1 && e.getBoundingClientRect().height < innerHeight / 2 && e.offsetWidth > innerWidth / 2; }).map((e) => e.getBoundingClientRect().bottom));
          const atEnd = Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 2;
          return { top: Math.round(t.getBoundingClientRect().top), anchor, fixedBottom: Math.round(fixedBottom), atEnd };
        }, href);
        if (r.missing) { bad.push(`${u} @${W} ${href}: no target on the page`); continue; }
        const ok = r.anchor != null ? Math.abs(r.top - r.anchor) <= 3 || (r.atEnd && r.top > r.anchor) : (r.top >= r.fixedBottom - 3 && (r.top <= r.fixedBottom + 60 || r.atEnd));
        if (!ok) bad.push(`${u} @${W} ${href}: section top ${r.top}px, should be ${r.anchor != null ? r.anchor + 'px (menu anchor offset)' : `${r.fixedBottom}-${r.fixedBottom + 60}px (below the fixed bars)`}`);
      }
    } catch (e) { bad.push(`${u} @${W}: ${e.message.split('\n')[0]}`); }
    await pg.close();
  }
  await b.close(); await srv.close();
  for (const x of bad) console.log('FAIL ' + x);
  console.log(`anchor-landing: ${list.length} pages, ${clicks} menu clicks, ${bad.length} off target`); process.exit(bad.length ? 1 : 0);
})();

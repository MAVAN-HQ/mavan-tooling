#!/usr/bin/env node
/* scroll-runaway.cjs (MyWellness 2026-12-11, Andrew on a sales call: "it forces me to scroll down ... to the footer and
 * sticks there"): a page must stay where the visitor stops scrolling. On pages with an in-page sticky menu, the sticky
 * script un-stuck and re-stuck the bar on every scroll event to measure it; Chrome's scroll anchoring read the flicker as
 * a content jump and moved the scroll position, which fired the next scroll event: a loop to the bottom. QA had only set
 * scrollY directly, or never waited after scrolling.
 * This scrolls with the mouse wheel past every sticky element, lets go, and watches 4s: drift > 50px fails.
 * Serves the built dist itself (no staging needed; never a production host).
 *   node scroll-runaway.cjs <site> [--all] [--max 10] [--base http://staging]   exit 1 on any drift
 */
const fs = require('fs'), path = require('path'); const { createRequire } = require('module');
const { chromium } = createRequire('D:/Claude Code Projects/migration-tools/')('playwright');
const { serve, pages, refuseProd } = require('./serve-dist.cjs');
const argv = process.argv.slice(2); const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const site = path.resolve(argv[0] || '.'), dist = path.join(site, 'dist'); refuseProd(opt('base'), site);
const sticky = pages(dist, (h) => /data-sticky=|elementor-sticky|position:\s*sticky/.test(h));
const max = +opt('max', 10); const list = ['/', ...(argv.includes('--all') ? sticky : sticky.filter((_, i) => i % Math.max(1, Math.floor(sticky.length / max)) === 0).slice(0, max))].filter((v, i, a) => a.indexOf(v) === i);
const WIDTHS = [[1440, 900], [1024, 768], [390, 844]];
(async () => {
  const srv = opt('base') ? { base: opt('base').replace(/\/$/, ''), close: async () => {} } : await serve(dist);
  const b = await chromium.launch(); let fail = 0, runs = 0;
  for (const u of list) for (const [W, H] of WIDTHS) {
    const pg = await b.newPage({ viewport: { width: W, height: H } });
    try {
      await pg.goto(srv.base + u, { waitUntil: 'load', timeout: 60000 }); await pg.waitForTimeout(3500); await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
      const { target, max: pmax } = await pg.evaluate(() => { const els = [...document.querySelectorAll('[data-sticky], .elementor-sticky, *')].filter((e, i) => i < 4000 && (e.hasAttribute('data-sticky') || e.classList.contains('elementor-sticky') || getComputedStyle(e).position === 'sticky')); const tops = els.map((e) => e.getBoundingClientRect().top + scrollY); const max = document.documentElement.scrollHeight - innerHeight; return { target: Math.min(max - 50, Math.max(2500, ...tops.map((t) => t + 400))), max }; });
      await pg.mouse.move(W / 2, H / 2);
      for (let k = 0; k < 400 && (await pg.evaluate(() => scrollY)) < target; k++) { await pg.mouse.wheel(0, 100); await pg.waitForTimeout(40); }
      await pg.waitForTimeout(300); const stop = await pg.evaluate(() => Math.round(scrollY)); let worst = 0, end = stop;
      for (let k = 0; k < 8; k++) { await pg.waitForTimeout(500); end = await pg.evaluate(() => Math.round(scrollY)); worst = Math.max(worst, Math.abs(end - stop)); }
      runs++; if (worst > 50) { fail++; console.log(`FAIL ${u} @${W}: stopped at ${stop}, page moved by itself to ${end} (page end ${pmax})`); }
    } catch (e) { fail++; console.log(`FAIL ${u} @${W}: ${e.message.split('\n')[0]}`); }
    await pg.close();
  }
  await b.close(); await srv.close();
  console.log(`scroll-runaway: ${list.length} pages x ${WIDTHS.length} widths, ${runs} runs, ${fail} drifting`); process.exit(fail ? 1 : 0);
})();

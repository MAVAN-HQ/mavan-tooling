#!/usr/bin/env node
/* popup-close.cjs (PD-406 automated, MyWellness 2026-12-11, Andrew: "the exit pop doesn't have the X to leave, it's just
 * an empty box"): every popup's close X must be visible: at least 12px and 3:1 against what is painted under it
 * (WCAG non-text contrast), and tappable: a 44x44 area around it closes the popup (Julia's post-launch audit 12/11: the
 * X was an 18x18 tap target on phones). Live drew 7 guide popups' X #1F2124 on a black panel; our focus ring outlined the invisible X.
 * Popups: Elementor markup (.elementor-popup-modal) or the parity build's [data-gp]. Each is forced open on a page
 * that carries it. Serves the built dist itself (never a production host).
 *   node popup-close.cjs <site> [--base http://staging]     exit 1 on any invisible or tiny X
 */
const fs = require('fs'), path = require('path'); const { createRequire } = require('module');
const { chromium } = createRequire('D:/Claude Code Projects/migration-tools/')('playwright');
const { serve, pages, refuseProd } = require('./serve-dist.cjs');
const argv = process.argv.slice(2); const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const site = path.resolve(argv[0] || '.'), dist = path.join(site, 'dist'); refuseProd(opt('base'), site);
const where = {};
for (const u of pages(dist, (h) => /elementor-popup-modal|data-gp="/.test(h))) { const h = fs.readFileSync(path.join(dist, u, 'index.html'), 'utf8'); for (const m of h.matchAll(/(?:id="elementor-popup-modal-|data-gp=")(\d+)"/g)) where[m[1]] ||= u; }
const lum = (c) => { const [r, g, b] = (c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
(async () => {
  const srv = opt('base') ? { base: opt('base').replace(/\/$/, ''), close: async () => {} } : await serve(dist);
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1440, height: 900 } }); const bad = [];
  for (const [id, u] of Object.entries(where)) {
    await pg.goto(srv.base + u, { waitUntil: 'load', timeout: 60000 }); await pg.waitForTimeout(800);
    const r = await pg.evaluate((id) => {
      const all = [...document.querySelectorAll('[data-gp], .elementor-popup-modal')]; all.forEach((p) => { p.hidden = true; p.style.display = 'none'; });
      const pp = document.querySelector(`[data-gp="${id}"]`) || document.getElementById('elementor-popup-modal-' + id); if (!pp) return { none: 'popup not in page' };
      pp.hidden = false; pp.style.display = 'flex';
      const x = pp.querySelector('[data-gp-close], .dialog-close-button, [aria-label="Close"]'); if (!x) return { none: 'no close control' };
      const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return { none: 'close control hidden by design' };
      const ic = x.querySelector('svg') || x.querySelector('i') || x; const ir = ic.getBoundingClientRect();
      const fill = ic.tagName.toLowerCase() === 'svg' ? getComputedStyle(ic.querySelector('path') || ic).fill : getComputedStyle(ic).color;
      let bg = null, img = false;
      for (const e of document.elementsFromPoint(ir.left + ir.width / 2, ir.top + ir.height / 2).filter((e) => !x.contains(e))) { const c = getComputedStyle(e); if (c.backgroundImage !== 'none' || e.tagName === 'IMG' || e.tagName === 'VIDEO') { img = true; break; } if (c.backgroundColor !== 'rgba(0, 0, 0, 0)') { bg = c.backgroundColor; break; } }
      if (!bg && !img) bg = 'rgb(255, 255, 255)';
      const cx = ir.left + ir.width / 2, cy = ir.top + ir.height / 2; const tap = [[-21, -21], [21, -21], [-21, 21], [21, 21]].every(([dx, dy]) => { const e = document.elementFromPoint(cx + dx, cy + dy); return !!(e && x.contains(e)) || e === x; });
      return { fill, bg, img, size: Math.round(Math.min(ir.width, ir.height)), tap };
    }, id);
    if (r.none) { console.log(`note popup ${id} (${u}): ${r.none}`); continue; }
    if (r.size < 12) bad.push(`popup ${id} (${u}): close X is ${r.size}px (min 12)`);
    if (!r.tap) bad.push(`popup ${id} (${u}): close X tap area smaller than 44x44 (a tap 21px from its centre misses)`);
    if (r.img) { console.log(`look popup ${id} (${u}): X ${r.fill} over an image or video, check by eye`); continue; }
    const k = ratio(r.fill, r.bg); if (k < 3) bad.push(`popup ${id} (${u}): close X ${r.fill} on ${r.bg} = ${k.toFixed(1)}:1 (needs 3:1)`);
  }
  await b.close(); await srv.close();
  for (const x of bad) console.log('FAIL ' + x);
  console.log(`popup-close: ${Object.keys(where).length} popups, ${bad.length} problem(s)`); process.exit(bad.length ? 1 : 0);
})();

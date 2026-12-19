#!/usr/bin/env node
/* form-text-contrast.cjs (Dr. Chow, live 2026-12-18, Eli: "still fucking grey text"): text a visitor TYPES into a form field
 * must be readable: at least 4.5:1 against the field's painted background (WCAG 1.4.3). Dr. Chow's Elementor kit set every
 * input to #F5F2EC2E (cream at 18% opacity) for a dark footer form, and that form carried a custom .white-text-form class to
 * override it; the Membership Form on a dark panel never had the class, so typed text was 1.2:1, nearly invisible. Live
 * had it too (inherited), so parity checks passed it; nobody types into fields in a screenshot diff.
 * For each distinct form in the built dist (one page per form: data-lead-form name + widget id, or the form's id/name), it
 * types into every text-like field and composites the computed text colour (alpha included) over the backgrounds painted
 * under it (the field's own, then each ancestor's, down to the first opaque one; white if none). Background images are not
 * modelled: a field over a photo is reported as WARN, not judged. Placeholders are not judged (WCAG does not require them).
 * Serves the built dist itself (never a production host).
 * Owner-approved exceptions (Glow 2026-12-18: white on brand pink, kept as live): <site>/inventory/predns/form-contrast-known.json
 *   { "known": [{ "form": "<form key substring, e.g. Blog Form>", "field"?: "<field name substring>", "reason": "...", "by": "Eli", "date": "YYYY-MM-DD" }] }
 *   A matching failure is reported as KNOWN (passes); an entry without reason/by/date does not count; an entry that no
 *   longer matches anything is reported as STALE (remove it).
 *   node form-text-contrast.cjs <site> [--base http://staging] [--min 4.5]    exit 1 on any unreadable typed text
 *   node form-text-contrast.cjs --selftest                                    proves it fails on a planted faint field
 */
const fs = require('fs'), os = require('os'), path = require('path'); const { createRequire } = require('module');
const { chromium } = createRequire('D:/Claude Code Projects/migration-tools/')('playwright');
const { serve, pages, refuseProd } = require('./serve-dist.cjs');
const argv = process.argv.slice(2); const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };

// one page per distinct form, keyed from the HTML (data-lead-form name, nearest Elementor widget id, else form id/name/action)
function formPages(dist) {
  const seen = new Map();
  for (const u of pages(dist, (h) => /<form\b/i.test(h))) {
    const h = fs.readFileSync(path.join(dist, u, 'index.html'), 'utf8');
    for (const m of h.matchAll(/<form\b[^>]*>/gi)) {
      const tag = m[0], before = h.slice(Math.max(0, m.index - 1500), m.index);
      const wid = (before.match(/data-id="([a-z0-9]+)"(?![\s\S]*data-id=")/) || [])[1] || '';
      const name = (tag.match(/data-lead-form="([^"]*)"/) || tag.match(/\b(?:id|name)="([^"]*)"/) || tag.match(/action="([^"]*)"/) || [])[1] || 'form';
      const key = name + (wid ? '#' + wid : '');
      if (!seen.has(key)) seen.set(key, u);
    }
  }
  return seen;
}

async function check(base, list, min) {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const bad = [], warn = [], okList = [];
  const done = new Set(); const pagesToVisit = [...new Set(list.values())];
  for (const u of pagesToVisit) {
    await pg.goto(base + u, { waitUntil: 'load', timeout: 60000 }); await pg.waitForTimeout(500);
    const res = await pg.evaluate(() => {
      const parse = (c) => { const m = (c || '').match(/[\d.]+/g) || []; return { r: +m[0] || 0, g: +m[1] || 0, b: +m[2] || 0, a: m[3] === undefined ? (m.length >= 3 ? 1 : 0) : +m[3] }; };
      const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
      const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const ratio = (x, y) => { const a = lum(x), b2 = lum(y); return (Math.max(a, b2) + 0.05) / (Math.min(a, b2) + 0.05); };
      const out = [];
      for (const f of document.querySelectorAll('form')) {
        const w = f.closest('[data-id]'); const nm = f.getAttribute('data-lead-form') || f.id || f.getAttribute('name') || f.getAttribute('action') || 'form'; const key = nm + (w ? '#' + w.getAttribute('data-id') : '');
        const fields = [...f.querySelectorAll('input:not([type]), input[type=text], input[type=email], input[type=tel], input[type=number], input[type=url], input[type=search], textarea')].filter((i) => (i.offsetParent !== null || i.getClientRects().length) && i.tabIndex !== -1 && !/^(hp|honeypot)|_hp$|website_url$/i.test(i.name || '') && !i.closest('[aria-hidden="true"]') && i.getBoundingClientRect().right > 0);
        for (const i of fields) {
          const layers = []; let img = false;
          for (let el = i; el; el = el.parentElement) { const cs = getComputedStyle(el); if (cs.backgroundImage && cs.backgroundImage !== 'none' && !/gradient/.test(cs.backgroundImage) && el !== i) img = true; const c = parse(cs.backgroundColor); if (c.a > 0) { layers.push(c); if (c.a >= 1) break; } }
          let bg = { r: 255, g: 255, b: 255, a: 1 }; for (let k = layers.length - 1; k >= 0; k--) bg = over(layers[k], bg);
          const tc = parse(getComputedStyle(i).color); const fg = over(tc, bg);
          out.push({ key, field: i.name || i.id || i.type, color: getComputedStyle(i).color, bg: `rgb(${bg.r | 0}, ${bg.g | 0}, ${bg.b | 0})`, ratio: Math.round(ratio(fg, bg) * 100) / 100, img });
        }
      }
      return out;
    });
    for (const r of res) {
      const id = r.key + '|' + r.field; if (done.has(id)) continue; done.add(id);
      const line = `${r.key} on ${u}: field ${r.field} typed text ${r.color} on ${r.bg} = ${r.ratio}:1`;
      if (r.ratio < min && r.img) warn.push(line + ' (background image under it: check by eye)');
      else if (r.ratio < min) bad.push(line); else okList.push(line);
    }
  }
  await b.close(); return { bad, warn, okList };
}

async function selftest() {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'form-contrast-'));
  const page = (dir, css) => { fs.mkdirSync(path.join(t, dir, 'dist', 'f'), { recursive: true }); fs.writeFileSync(path.join(t, dir, 'dist', 'f', 'index.html'), `<!doctype html><html><body style="margin:0"><div style="background:#1c1c1c;padding:40px"><form data-lead-form="Test Form"><input type="email" name="email" style="${css}"></form></div></body></html>`); return path.join(t, dir, 'dist'); };
  let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
  for (const [dir, css, expectBad, label] of [
    ['faint', 'color:#F5F2EC2E;background:rgba(255,255,255,.04)', true, 'fails typed text at 18% cream on a dark panel (Dr. Chow Membership Form)'],
    ['white', 'color:#fff;background:rgba(255,255,255,.04)', false, 'passes white typed text on the same panel'],
    ['dark', 'color:#1f2124;background:transparent', true, 'fails near-black typed text on a dark panel (no field background)'],
  ]) {
    const dist = page(dir, css); const s = await serve(dist);
    try { const r = await check(s.base, formPages(dist), 4.5); ok((r.bad.length > 0) === expectBad, label); } finally { await s.close(); }
  }
  { // a known-list entry turns the planted failure into a pass; one without by/date does not
    const dist = page('known', 'color:#F5F2EC2E;background:rgba(255,255,255,.04)'); const site = path.dirname(dist); fs.mkdirSync(path.join(site, 'inventory', 'predns'), { recursive: true });
    const kf = path.join(site, 'inventory', 'predns', 'form-contrast-known.json'); const me = __filename; const cp = require('child_process');
    fs.writeFileSync(kf, JSON.stringify({ known: [{ form: 'Test Form', reason: 'kept as live', by: 'Eli', date: '2026-12-18' }] }));
    ok(cp.spawnSync(process.execPath, [me, site], { encoding: 'utf8' }).status === 0, 'a signed known-list entry passes the planted failure as KNOWN');
    fs.writeFileSync(kf, JSON.stringify({ known: [{ form: 'Test Form', reason: 'kept as live' }] }));
    ok(cp.spawnSync(process.execPath, [me, site], { encoding: 'utf8' }).status === 1, 'an entry without by/date does not count');
  }
  fs.rmSync(t, { recursive: true, force: true });
  console.log(fails ? `${fails} selftest failure(s)` : 'selftest: all ok'); process.exit(fails ? 1 : 0);
}

(async () => {
  if (argv[0] === '--selftest') return selftest();
  const site = path.resolve(argv[0] || '.'), dist = path.join(site, 'dist'); refuseProd(opt('base'), site);
  if (!fs.existsSync(dist)) { console.log('form-text-contrast: no dist/ in ' + site + ' (build first)'); process.exit(2); }
  const list = formPages(dist);
  if (!list.size) { console.log('form-text-contrast: no forms in dist (PASS)'); return; }
  const srv = opt('base') ? { base: opt('base').replace(/\/$/, ''), close: async () => {} } : await serve(dist);
  let r; try { r = await check(srv.base, list, Number(opt('min', 4.5))); } finally { await srv.close(); }
  const kf = path.join(site, 'inventory', 'predns', 'form-contrast-known.json');
  const known = fs.existsSync(kf) ? (JSON.parse(fs.readFileSync(kf, 'utf8')).known || []) : [];
  const used = new Set(); const kept = [];
  r.bad = r.bad.filter((line) => { const k = known.findIndex((e) => e.form && e.reason && e.by && e.date && line.includes(e.form) && (!e.field || line.includes('field ' ) && line.includes(e.field))); if (k < 0) return true; used.add(k); kept.push(line + `  [${known[k].reason}; ${known[k].by} ${known[k].date}]`); return false; });
  for (const x of kept) console.log('  KNOWN ' + x);
  known.forEach((e, i) => { if (!(e.reason && e.by && e.date)) console.log(`  IGNORED known entry ${i} (needs reason, by and date): ${JSON.stringify(e)}`); else if (!used.has(i)) console.log(`  STALE known entry ${i} matches nothing now, remove it: ${e.form}${e.field ? ' / ' + e.field : ''}`); });
  for (const w of r.warn) console.log('  WARN ' + w);
  if (r.bad.length) { console.log(`form-text-contrast: FAIL, ${r.bad.length} field(s) where typed text is unreadable (< ${opt('min', 4.5)}:1):`); for (const x of r.bad) console.log('  ' + x); process.exit(1); }
  console.log(`form-text-contrast: PASS (${list.size} distinct form(s), ${r.okList.length} field(s) readable)`);
})().catch((e) => { console.error('form-text-contrast: ERROR ' + e.message); process.exit(2); });

#!/usr/bin/env node
/* otto-baked.cjs (Enlightened, 2026-12-20): a live site that loads SearchAtlas OTTO ("dynamic optimization": the
 * sa-dynamic-optimization data: loader -> searchatlas.com/scripts/dynamic_optimization.js) gets SEO edits applied IN THE
 * BROWSER: title, meta, headings, alt text, links, schema. Our crawl blocks searchatlas.com (PD-462), so a rebuild holds
 * the page BEFORE OTTO and silently drops every OTTO edit Google sees on live. Eli 2026-12-20: copy every OTTO change into
 * the build as-is (the script stays out), then edit SEO by hand going forward.
 *
 * The capture is _tools/otto-capture.cjs (renders live with SearchAtlas allowed, diffs the SEO fields before/after,
 * writes inventory/otto/otto-record.json). This gate:
 *   - live does not load OTTO (no sa-dynamic-optimization / searchatlas.com in the scrape, or on the live home page
 *     when there is no scrape)                                              -> PASS (not applicable)
 *   - live loads OTTO and the build has no record                            -> FAIL
 *   - record covers fewer than 90% of the built routes, or is > 14 days old  -> FAIL (re-run the capture)
 *   - any recorded OTTO change not marked baked: true                        -> FAIL (copy it into the build, mark it)
 *   - else PASS (says when OTTO's data request was refused on every page: nothing to bake, and why)
 *   node otto-baked.cjs <site>          exit 1 = FAIL
 *   node otto-baked.cjs --selftest      planted cases: no record, thin record, stale record, unbaked change fail;
 *                                       baked / no-OTTO / refused-data pass
 */
const fs = require('fs'), os = require('os'), path = require('path');
const OTTO = /sa-dynamic-optimization|searchatlas\.com\/scripts\/dynamic_optimization|dashboard\.searchatlas\.com/i;
const MAX_AGE_DAYS = 14;

function builtRoutes(site) {
  const d = path.join(site, 'dist'); if (!fs.existsSync(d)) return 0; let n = 0;
  const walk = (x, rel) => { for (const e of fs.readdirSync(x, { withFileTypes: true })) { if (e.isDirectory()) { if (!/^(_astro|media|fonts)$/.test(e.name)) walk(path.join(x, e.name), rel + e.name + '/'); } else if (e.name === 'index.html' && !/^\/404\//.test(rel)) n++; } };
  walk(d, '/'); return n;
}
function scrapeHasOtto(site) {
  for (const dir of ['_source/raw', '_source/rendered', '_source']) {
    const d = path.join(site, dir); if (!fs.existsSync(d) || !fs.statSync(d).isDirectory()) continue;
    const files = fs.readdirSync(d).filter((f) => f.endsWith('.html')); if (!files.length) continue;
    return { known: true, otto: files.some((f) => OTTO.test(fs.readFileSync(path.join(d, f), 'utf8'))), where: dir };
  }
  return { known: false };
}
async function liveHasOtto(site) {
  let orig = null; try { orig = require(path.join(site, '_tools', 'site.cjs')).orig; } catch {}
  if (!orig) return { known: false };
  try { const r = await fetch(orig + '/', { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131 Safari/537.36' } }); return { known: true, otto: OTTO.test(await r.text()), where: orig }; } catch { return { known: false }; }
}
async function check(site, { now = Date.now(), offline = false, live = null } = {}) {
  let src = scrapeHasOtto(site); if (!src.known && !offline) src = await liveHasOtto(site);
  // live can DROP OTTO after the capture (PD-529, Peace Love Tox 2026-12-26): the scrape still has the script and the
  // build still bakes OTTO's old titles/descriptions, which live no longer shows. Online, the live home page decides.
  const now_ = live || (offline ? null : (src.where && /^https?:/.test(src.where) ? src : await liveHasOtto(site)));
  if (src.otto && now_ && now_.known && !now_.otto) {
    const fr = path.join(site, 'inventory', 'otto', 'otto-record.json'); let r0 = null; try { r0 = JSON.parse(fs.readFileSync(fr, 'utf8')); } catch {}
    if (r0 && r0.removedOnLive) return { ok: true, msg: `live dropped SearchAtlas OTTO (${r0.removedOnLive}); the build no longer bakes its edits: not applicable` };
    return { ok: false, msg: `the scrape loads SearchAtlas OTTO but live (${now_.where}) no longer does: remove the baked OTTO edits from the build (site.cjs ottoApply rule), then set removedOnLive: "<date>" in inventory/otto/otto-record.json` };
  }
  if (!src.known) return { ok: false, msg: 'cannot tell whether live loads OTTO: no scrape (_source/raw) and the live home page did not load' };
  if (!src.otto) return { ok: true, msg: `live does not load SearchAtlas OTTO (${src.where}): not applicable` };
  const f = path.join(site, 'inventory', 'otto', 'otto-record.json');
  if (!fs.existsSync(f)) return { ok: false, msg: `live loads SearchAtlas OTTO (${src.where}) and the build has no OTTO record: run node _tools/otto-capture.cjs --workers 2 --verify, copy every change into the build, mark it baked` };
  let rec; try { rec = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return { ok: false, msg: 'inventory/otto/otto-record.json does not parse: ' + e.message }; }
  const routes = builtRoutes(site); const issues = [];
  if (!(rec.pages > 0)) issues.push('record covers 0 pages');
  else if (routes && rec.pages < Math.ceil(routes * 0.9)) issues.push(`record covers ${rec.pages} pages, the build has ${routes} (needs >= 90%): re-run the capture on every page`);
  const age = (now - Date.parse(rec.date)) / 864e5;
  if (!(age >= 0) || age > MAX_AGE_DAYS) issues.push(`record dated ${rec.date} is older than ${MAX_AGE_DAYS} days: OTTO edits change on live, re-run the capture`);
  const unbaked = (rec.changes || []).filter((c) => !c.baked);
  if (unbaked.length) issues.push(`${unbaked.length} page(s) with OTTO changes not baked into the build: ${unbaked.slice(0, 6).map((c) => c.route).join(' ')}`);
  if (issues.length) return { ok: false, msg: issues.join('; ') };
  const st = rec.ottoApiStatuses || {}; const refused = Object.keys(st).length && !st['200'];
  return { ok: true, msg: `OTTO record ${rec.date}: ${rec.pages} pages, ${(rec.changes || []).length} with OTTO changes, all baked` + (refused ? `; NOTE OTTO's data request was refused on every page (${JSON.stringify(st)}): OTTO applies nothing on live today. If SearchAtlas is switched back on before DNS, re-run the capture` : '') };
}

if (process.argv[2] === '--selftest') {
  (async () => {
    const t = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-baked-')); let fails = 0;
    const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
    const today = new Date().toISOString().slice(0, 10);
    const mk = (name, { otto = true, rec = null, routes = 10 } = {}) => {
      const d = path.join(t, name); fs.mkdirSync(path.join(d, '_source', 'raw'), { recursive: true });
      fs.writeFileSync(path.join(d, '_source', 'raw', 'home.html'), otto ? '<head><script id="sa-dynamic-optimization" data-uuid="x" src="data:text/javascript;base64,AA=="></script></head>' : '<head></head>');
      for (let i = 0; i < routes; i++) { fs.mkdirSync(path.join(d, 'dist', 'p' + i), { recursive: true }); fs.writeFileSync(path.join(d, 'dist', 'p' + i, 'index.html'), 'x'); }
      if (rec) { fs.mkdirSync(path.join(d, 'inventory', 'otto'), { recursive: true }); fs.writeFileSync(path.join(d, 'inventory', 'otto', 'otto-record.json'), JSON.stringify(rec)); }
      return d;
    };
    const R = (o) => ({ date: today, pages: 10, ottoApiStatuses: { 200: 10 }, changes: [], ...o });
    ok(!(await check(mk('norec'), { offline: true })).ok, 'OTTO on live, no record -> FAIL');
    ok(!(await check(mk('thin', { rec: R({ pages: 3 }) }), { offline: true })).ok, 'record covers 3 of 10 pages -> FAIL');
    ok(!(await check(mk('stale', { rec: R({ date: '2026-01-01' }) }), { offline: true })).ok, 'record older than 14 days -> FAIL');
    ok(!(await check(mk('unbaked', { rec: R({ changes: [{ route: '/a/', changes: [{ field: 'title' }], baked: false }] }) }), { offline: true })).ok, 'an OTTO change not baked -> FAIL');
    ok((await check(mk('baked', { rec: R({ changes: [{ route: '/a/', changes: [{ field: 'title' }], baked: true }] }) }), { offline: true })).ok, 'every change baked -> PASS');
    ok((await check(mk('nootto', { otto: false }), { offline: true })).ok, 'live without OTTO, no record -> PASS (n/a)');
    const r = await check(mk('refused', { rec: R({ ottoApiStatuses: { 401: 10 } }) }), { offline: true });
    ok(r.ok && /refused/.test(r.msg), 'OTTO data refused on every page, 0 changes -> PASS with the note');
    const gone = { known: true, otto: false, where: 'https://live.example.test' };
    ok(!(await check(mk('dropped', { rec: R({ changes: [{ route: '/a/', changes: [{ field: 'title' }], baked: true }] }) }), { offline: true, live: gone })).ok, 'scrape had OTTO, live dropped it, build still bakes it -> FAIL');
    ok((await check(mk('unbakedgone', { rec: R({ removedOnLive: today, changes: [{ route: '/a/', changes: [{ field: 'title' }], baked: true }] }) }), { offline: true, live: gone })).ok, 'live dropped OTTO, record marks removedOnLive -> PASS');
    fs.rmSync(t, { recursive: true, force: true });
    console.log(fails ? `\n${fails} self-test failure(s)` : '\nall otto-baked self-tests passed'); process.exit(fails ? 1 : 0);
  })();
} else {
  const site = path.resolve(process.argv[2] || '.');
  check(site).then((r) => { console.log((r.ok ? 'PASS ' : 'FAIL ') + r.msg); process.exitCode = r.ok ? 0 : 1; }); // exitCode, not exit(): exiting right after the live fetch trips a libuv assertion on Windows and the crash read as FAIL (PLT 12-26)
}
module.exports = { check };

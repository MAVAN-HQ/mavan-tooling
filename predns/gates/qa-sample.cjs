#!/usr/bin/env node
/* qa-sample.cjs: run the QA engine on a REPRESENTATIVE sample of a built site instead of every page.
 * A site with hundreds of blog posts would otherwise take hours (about 4s per page per viewport).
 *   node qa-sample.cjs <siteDir> [--per-group 2] [--max 36] [--viewports 1440x900,768x1024,390x844] [--all]
 * Pages are grouped by a structural signature (first path segment, depth, section-count bucket, has-form, has-accordion, has-video/iframe)
 * and the smallest and largest page of each group are scanned, plus "/". --all scans every page (slow).
 * Exit code is the QA engine's (1 on any live fault). The sample list is written to <site>/inventory/predns/qa/sample.txt so
 * the coverage is on record: the unscanned pages are the 'not verified' part of the audit.
 */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const argv = process.argv.slice(2); const site = path.resolve(argv[0] || '.'); const dist = path.join(site, 'dist');
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const perGroup = Number(opt('per-group', 2)), max = Number(opt('max', 36)), all = argv.includes('--all');
if (!fs.existsSync(dist)) { console.error('no dist/ in ' + site); process.exit(2); }
const pages = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== '_astro' && e.name !== 'node_modules') walk(f); continue; } if (!e.name.endsWith('.html')) continue; let r = '/' + path.relative(dist, f).split(path.sep).join('/'); r = r.replace(/index\.html$/, '').replace(/\.html$/, ''); if (r.length > 1 && r.endsWith('/')) r = r.slice(0, -1); if (r === '/404') continue; pages.push({ route: r || '/', file: f }); } })(dist);
const sig = (p) => { const h = fs.readFileSync(p.file, 'utf8'); const seg = p.route.split('/').filter(Boolean); const secs = (h.match(/<section\b/gi) || []).length; return { size: h.length, key: [seg.length > 1 ? seg[0] : seg.length ? 'flat' : 'root', Math.min(seg.length, 3), secs === 0 ? 's0' : secs <= 3 ? 's1-3' : secs <= 8 ? 's4-8' : 's9+', /<form\b/i.test(h) ? 'form' : '', /<details\b/i.test(h) ? 'acc' : '', /<(iframe|video)\b/i.test(h) ? 'media' : ''].join('|') }; };
const groups = new Map(); for (const p of pages) { const s = sig(p); p.size = s.size; (groups.get(s.key) || groups.set(s.key, []).get(s.key)).push(p); }
let pick = new Set(['/']); if (!all) { for (const [, g] of groups) { g.sort((a, b) => a.size - b.size); const idx = perGroup >= g.length ? g.map((_, i) => i) : [0, g.length - 1].slice(0, perGroup); idx.forEach((i) => pick.add(g[i].route)); } }
else pages.forEach((p) => pick.add(p.route));
let list = [...pick]; if (!all && list.length > max) { const keep = ['/', ...list.filter((r) => r !== '/').sort((a, b) => a.length - b.length).slice(0, max - 1)]; list = keep; }
const out = path.join(site, 'inventory', 'predns', 'qa'); fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'sample.txt'), `# ${list.length} of ${pages.length} pages scanned (${groups.size} structural groups). Unscanned pages are NOT verified by this gate.\n` + list.join('\n') + '\n');
console.log(`QA sample: ${list.length} of ${pages.length} pages in ${groups.size} groups`);
const qa = path.resolve(__dirname, '..', '..', 'qa', 'run.cjs');
// approved exceptions: <site>/inventory/predns/qa-suppressions.json  { "suppress": [{ "rule", "component"?, "selector"?, "reason" }] }; every one needs a reason (the engine refuses a suppression without one)
const supp = path.join(site, 'inventory', 'predns', 'qa-suppressions.json');
const r = cp.spawnSync('node', [qa, '--dist', dist, '--paths', list.join(','), '--out', out, ...(opt('viewports') ? ['--viewports', opt('viewports')] : []), ...(fs.existsSync(supp) ? ['--config', supp] : [])], { stdio: 'inherit' });
process.exit(r.status === null ? 2 : r.status);

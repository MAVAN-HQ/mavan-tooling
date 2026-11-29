// style-snapshot.mjs: a baseline diff for a built site. Ported from HEKA's tools/style-snapshot.mjs.
//
//   SNAPSHOT  node site-tools/style-snapshot.mjs <dist dir> <out.json>          (or: --site <repo dir> <out.json>, which uses <repo>/dist)
//     Serves the built dist/ folder and records, for every page at phone (412px) and desktop (1280px) width, a hash of the computed style of every element,
//     plus script errors. Animations and transitions are frozen, third-party requests are blocked, so two runs of the same build give the same hash.
//     --only /about/,/contact/   limit to those pages (default: every built page)
//     Optional form behaviour (off by default):  --form <css selector> [--form-path /contact/]
//       fills the first matching form on that page with test values, submits it, and records which field names were posted. POSTs to the local server are
//       answered with {"ok":true}; nothing leaves the machine.
//   COMPARE   node site-tools/style-snapshot.mjs compare <a.json> <b.json>
//     Prints which page views differ and by how many elements (positional comparison, so an inserted element shifts everything after it, which is itself the signal).
//     Exit 0 when the two snapshots are identical, 1 when anything differs, 2 for bad input.
// Use: snapshot the dist before a CSS/JS refactor, snapshot it after, compare. Any difference means the change altered the page.
// Needs Playwright (see lib/resolve.cjs). Known limit: no hover/focus states and no scroll-triggered styles are captured.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { parseArgs, listPages } = require('./lib/site.cjs');
const resolve = require('./lib/resolve.cjs');

const args = parseArgs(process.argv.slice(2), ['site', 'form', 'form-path', 'only']);

if (args._[0] === 'compare') {
  const [, fa, fb] = args._;
  if (!fa || !fb || !fs.existsSync(fa) || !fs.existsSync(fb)) { console.error('usage: style-snapshot.mjs compare <a.json> <b.json>'); process.exit(2); }
  const A = JSON.parse(fs.readFileSync(fa, 'utf8')); const B = JSON.parse(fs.readFileSync(fb, 'utf8'));
  const views = [...new Set([...Object.keys(A.result), ...Object.keys(B.result)])].sort();
  const problems = []; let same = 0;
  for (const v of views) {
    const a = A.result[v]; const b = B.result[v];
    if (!a || !b) { problems.push(`${v}: only in ${a ? fa : fb}`); continue; }
    const errs = a.errors.length !== b.errors.length || a.errors.join('|') !== b.errors.join('|');
    if (a.hash === b.hash && !errs) { same++; continue; }
    let n = 0; const len = Math.max(a.lines.length, b.lines.length);
    for (let i = 0; i < len; i++) if (a.lines[i] !== b.lines[i]) n++;
    const which = []; for (let i = 0; i < len && which.length < 3; i++) if (a.lines[i] !== b.lines[i]) which.push((b.names?.[i] || a.names?.[i] || '#' + i));
    problems.push(`${v}: ${n} of ${len} elements differ (${a.elements} vs ${b.elements} elements)${which.length ? ', e.g. ' + which.join(' | ') : ''}${errs ? `; script errors ${a.errors.length} vs ${b.errors.length}` : ''}`);
  }
  const behSame = JSON.stringify(A.beh) === JSON.stringify(B.beh);
  if (!behSame) problems.push(`form behaviour differs: ${JSON.stringify(A.beh)} vs ${JSON.stringify(B.beh)}`);
  console.log(`${views.length} page views: ${same} identical, ${problems.length - (behSame ? 0 : 1)} differ` + (behSame ? '' : ', form behaviour differs'));
  problems.slice(0, 40).forEach((p) => console.log('  ' + p));
  if (problems.length > 40) console.log(`  ...and ${problems.length - 40} more`);
  process.exit(problems.length ? 1 : 0);
}

// ---- snapshot mode
let dist; let out;
if (args.site) { dist = path.resolve(args.site, 'dist'); out = args._[0]; } else { dist = args._[0] && path.resolve(args._[0]); out = args._[1]; }
if (args.form && !/^\/[^:]*$/.test(String(args['form-path'] || '/'))) { console.error(`style-snapshot: --form-path must be a site path like /contact/ (got "${args['form-path']}"). In Git Bash a leading / is rewritten to a Windows path: set MSYS_NO_PATHCONV=1 or use PowerShell.`); process.exit(2); }
if (!dist || !out || !fs.existsSync(dist)) { console.error('usage: style-snapshot.mjs <dist dir> <out.json>   |   --site <repo dir> <out.json>   |   compare <a.json> <b.json>'); process.exit(2); }
const siteDir = args.site ? path.resolve(args.site) : path.resolve(dist, '..');
const { chromium } = resolve.playwright(siteDir);

const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.xml': 'application/xml', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.ico': 'image/x-icon', '.txt': 'text/plain' };
const server = http.createServer((q, s) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); let f = path.join(dist, p);
  if (!f.startsWith(dist)) { s.writeHead(403); return s.end('no'); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { s.writeHead(404); return s.end('nf'); }
  s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const only = args.only ? String(args.only).split(',') : null;
const pages = [...listPages(dist).keys()].filter((u) => u !== '/404/' && (!only || only.includes(u))).sort();
const isLocal = (u) => u.startsWith(base);

const b = await chromium.launch(); const result = {};
for (const url of pages) {
  for (const [name, vp] of [['phone', { width: 412, height: 823 }], ['desktop', { width: 1280, height: 900 }]]) {
    const ctx = await b.newContext({ viewport: vp, reducedMotion: 'reduce' }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message.slice(0, 120)));
    await p.route('**/*', (r) => (isLocal(r.request().url()) ? r.continue() : r.abort())); // no third parties: identical, offline-deterministic runs
    await p.goto(base + url, { waitUntil: 'load' }).catch(() => {});
    await p.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
    await p.waitForTimeout(400);
    const snap = await p.evaluate(() => {
      const names = []; const props = []; const els = [...document.querySelectorAll('body, body *')].filter((e) => !['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(e.tagName)); const lines = [];
      for (const e of els) {
        const cs = getComputedStyle(e); if (!props.length) for (let i = 0; i < cs.length; i++) if (!cs[i].startsWith('--')) props.push(cs[i]);
        names.push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + '.' + String(e.className?.baseVal ?? e.className).trim().split(/s+/).join('.').slice(0, 50));
        lines.push(e.tagName + '.' + String(e.className?.baseVal ?? e.className).slice(0, 40) + '|' + props.map((k) => {
          // url(...) values resolve against the local server's origin, whose port changes every run: strip it so two runs of one build hash the same
          const v = cs.getPropertyValue(k).split(location.origin).join('');
          if (k === 'background-position' && v === '0px 0px') return '0% 0%';
          if (k === 'background-image') return v.replace(/ at ([0-9.]+%) 0px/g, ' at $1 0%');
          return v;
        }).join(';'));
      }
      return { n: els.length, lines, names };
    });
    const h = crypto.createHash('sha1'); for (const l of snap.lines) h.update(l);
    result[url + ' ' + name] = { elements: snap.n, hash: h.digest('hex'), errors: errs, lines: snap.lines.map((l) => crypto.createHash('sha1').update(l).digest('hex').slice(0, 8)), names: snap.names };
    await ctx.close();
  }
}

// optional behaviour: one form on one page
const beh = {};
if (args.form) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const p = await ctx.newPage(); let posted = null;
  await p.route('**/*', async (r) => {
    const rq = r.request();
    if (!isLocal(rq.url())) return r.abort();
    if (rq.method() === 'POST') { posted = rq.postData(); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); }
    return r.continue();
  });
  await p.goto(base + (args['form-path'] || '/'), { waitUntil: 'load' });
  const form = await p.$(String(args.form));
  if (form) {
    for (const i of await form.$$('input:not([type=hidden]):not([type=checkbox]):not([type=submit]), textarea')) {
      const t = (await i.getAttribute('type')) || 'text';
      await i.fill(t === 'email' ? 'a@b.co' : t === 'tel' ? '6315550100' : 'test').catch(() => {});
    }
    for (const c of await form.$$('input[type=checkbox]')) await c.check().catch(() => {});
    await form.evaluate((f) => f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    await p.waitForTimeout(800);
  }
  let keys = null;
  if (posted) { try { keys = Object.keys(JSON.parse(posted)).sort().join(','); } catch { keys = [...new URLSearchParams(posted).keys()].sort().join(','); } }
  beh.formFound = !!form; beh.posted = keys; beh.urlAfter = p.url().replace(base, '');
  await ctx.close();
}
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ result, beh }));
const views = Object.values(result);
console.log(`${views.length} page views, ${views.reduce((a, r) => a + r.elements, 0)} elements; script errors: ${views.reduce((a, r) => a + r.errors.length, 0)}${args.form ? '; form: ' + JSON.stringify(beh) : ''}`);
await b.close(); server.close();

#!/usr/bin/env node
/* parity-dist.cjs: static checks for parity builds (parity-starter layout: _source/raw = live's server HTML,
 * _source/html = the rendered capture, _source/css, _tools, dist). No browser, no network: reads files only.
 * Written 2026-12-12 from NewEra (LESSONS N1-N17) and Dr. Chow (C1-C14), whose kit/browser gates caught these late
 * or not at all. Every check FAILS when its input is empty (no capture, no dist pages, no tools): Dr. Chow's
 * inline-scripts gate PASSED on an empty inventory because the live fetch got a firewall page (C9).
 *
 *   node predns/gates/parity-dist.cjs "<site dir>" --check <name> [--dist dist]     exit 1 = found the problem, 2 = no input
 *   node predns/gates/parity-dist.cjs --selftest                                      plants each defect, must catch it
 *
 * Checks:
 *   capture-trackers  every browser capture tool (_tools/*: page.goto + writes _source) honours crawl.blockHosts, and the
 *                     rendered capture (_source/html) holds no phone number that live's raw HTML (_source/raw) lacks
 *                     (a call-tracking swap captured into the content; NewEra N1/N6, Dr. Chow C1/C4/C5, Iorio I47)
 *   empty-ids         elements live serves with data-id="" (class "elementor-element-") reach dist under a synthetic id
 *                     (empty-ids.cjs: fe00001...), and live's CSS on the bare class is mapped ([data-id="fe0..."]) (N4)
 *   jquery            a served page runs jQuery code ($(document), jQuery(, $.getScript) and no script it loads defines jQuery:
 *                     a jquery*.js file, a known bundle that embeds it (mc-validate.js), or a served local script whose contents
 *                     assign jQuery; inline code that defines it counts too (N5; a filename-only check failed an embedded copy)
 *   js-links          a container live links only by addon JS (data-premium-element-link / data-ha-element-link) has an
 *                     <a href> to the same URL on the built page (N16; MyDental's credit, PD-461)
 *   image-links       a link to a bare image file with no lightbox (data-glb / data-zlb / a lightbox class) where live opened Elementor's lightbox (N17)
 *   zero-byte         a 0-byte file in dist, public or src/assets (an upload live served empty, saved as an image; C6)
 *   local-assets      no <img src=""> (NewEra N3), and every local stylesheet, script, icon, img/srcset/source/video and CSS url() a built page or
 *                     dist CSS references exists in dist (a /vendor/ stylesheet never copied; C11)
 *   wp-assets         no served HTML/CSS loads /wp-content/plugins/ or /wp-content/themes/ from another host, or from a
 *                     local path that is not in dist (Elementor mask-shapes from the old host; C14)
 *   fragments         every <a href> with a #fragment to a built page finds id="fragment" (or a[name]) on that page
 *                     (nested-accordion item ids dropped: /concerns/#neck had no target; C13)
 *   mega-stretch      a mega-menu wrapper keeps the capture's frozen --stretch-left (non-zero px) and nothing on the
 *                     page recomputes it (setProperty('--stretch-left'): panels off-screen at other widths (N10)
 *   gate-inputs       site tools (_tools, scripts) that fetch with http(s).get never look at the status (a 403 firewall page counts
 *                     as the input; C9), and the kit selftest (_qa/SELFTEST.md) has no MISSED plant (C12)
 *   coverage          runs the site's _tools/content-coverage.cjs; fails on its failure AND when it compared 0 pages
 *                     (it exits 0 on an empty comparison; C8, PD-413)
 */
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const CHECKS = ['capture-trackers', 'empty-ids', 'jquery', 'js-links', 'image-links', 'zero-byte', 'local-assets', 'wp-assets', 'fragments', 'mega-stretch', 'gate-inputs', 'coverage'];
class NoInput extends Error {}
const need = (c, m) => { if (!c) throw new NoInput(m); };

const walk = (d, filt, acc = []) => { if (!fs.existsSync(d)) return acc; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!/^(node_modules|\.git)$/.test(e.name)) walk(p, filt, acc); } else if (!filt || filt(p)) acc.push(p); } return acc; };
const read = (f) => fs.readFileSync(f, 'utf8');
const ent = (s) => s.replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// dist pages: { route: '/a/b/', file, html }
const distPages = (dist) => walk(dist, (p) => p.endsWith('.html')).map((f) => { const r = '/' + path.relative(dist, f).replace(/\\/g, '/').replace(/index\.html$/, '').replace(/\.html$/, '/'); return { route: r, file: f, html: read(f) }; });
// parity-starter capture name for a route: /blog/page/2/ -> blog__page__2, / -> home
const slug = (route) => route.replace(/^\/|\/$/g, '').replace(/\//g, '__') || 'home';
const capture = (site, kind) => walk(path.join(site, '_source', kind), (p) => /\.html?$/.test(p));
const distFor = (dist, name) => { const s = path.basename(name).replace(/\.html?$/, ''); const r = s === 'home' ? '' : s.replace(/__/g, '/'); for (const f of [path.join(dist, r, 'index.html'), path.join(dist, r + '.html')]) if (fs.existsSync(f)) return f; return null; };

// phones (same patterns as parity-starter phone-parity-check.cjs)
const TEL = /tel:(?:\+?1)?[\s.-]?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})/g;
const SHOWN = /(?<![\d/=?&-])\(?([2-9]\d{2})\)?[\s.-]{0,2}([2-9]\d{2})[.-](\d{4})(?!\d)/g;
const phones = (h) => { const s = new Set(); for (const re of [TEL, SHOWN]) for (const m of h.matchAll(re)) s.add(m[1] + m[2] + m[3]); return s; };

// local reference resolution in dist
const isLocal = (u) => u && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u);
const SKIP_LOCAL = /^\/(?:_vercel|api)\//;
const resolves = (dist, fromRoute, u) => {
  let p = u.split('#')[0].split('?')[0]; if (!p) return true; try { p = decodeURIComponent(p); } catch { /* keep */ }
  const abs = p.startsWith('/') ? p : path.posix.join(fromRoute.endsWith('/') ? fromRoute : path.posix.dirname(fromRoute) + '/', p);
  if (SKIP_LOCAL.test(abs)) return true;
  const f = path.join(dist, abs); return fs.existsSync(f) && (fs.statSync(f).isFile() || fs.existsSync(path.join(f, 'index.html')));
};
const attrOf = (tag, name) => { const m = tag.match(new RegExp('\\s' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i')); return m ? ent(m[2] ?? m[3] ?? m[4] ?? '') : null; };
const cssUrls = (css) => [...css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi)].map((m) => m[2].trim());
const htmlRefs = (h) => {
  const out = [];
  for (const m of h.matchAll(/<link\b[^>]*>/gi)) { const rel = (attrOf(m[0], 'rel') || '').toLowerCase(); if (/stylesheet|preload|modulepreload|icon|manifest/.test(rel)) out.push(attrOf(m[0], 'href')); }
  for (const m of h.matchAll(/<script\b[^>]*\ssrc\s*=[^>]*>/gi)) out.push(attrOf(m[0], 'src'));
  for (const m of h.matchAll(/<(?:img|source|video|audio|track)\b[^>]*>/gi)) { out.push(attrOf(m[0], 'src'), attrOf(m[0], 'poster')); const ss = attrOf(m[0], 'srcset'); if (ss) for (const c of ss.split(',')) out.push(c.trim().split(/\s+/)[0]); }
  for (const m of h.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) out.push(...cssUrls(m[1]));
  for (const m of h.matchAll(/\sstyle="([^"]*url\([^"]*)"/gi)) out.push(...cssUrls(ent(m[1])));
  return out.filter((u) => u && !/^data:/i.test(u));
};

function run(name, site, distName = 'dist') {
  const dist = path.join(site, distName), bad = [];
  const pagesNeeded = () => { const ps = distPages(dist); need(ps.length, 'no built pages in ' + dist + ': build first'); return ps; };
  if (name === 'capture-trackers') {
    const tools = walk(path.join(site, '_tools'), (p) => /\.(c|m)?js$/.test(p) && !/[\\/]data[\\/]/.test(p));
    for (const f of tools) { const s = read(f); if (/\.goto\(/.test(s) && /_source/.test(s) && /\.content\(\)/.test(s) && !/blockHosts/.test(s)) bad.push(`${path.relative(site, f)}: captures pages in a browser but never applies crawl.blockHosts (call tracking / SEO-rewrite scripts run during the capture)`); }
    const raw = capture(site, 'raw'), html = capture(site, 'html'); need(raw.length && html.length, 'no _source/raw or _source/html capture in ' + site);
    const canon = new Set(); for (const f of raw) for (const n of phones(read(f))) canon.add(n);
    const extra = new Map(); for (const f of html) for (const n of phones(read(f))) if (!canon.has(n)) (extra.get(n) || extra.set(n, []).get(n)).push(path.basename(f));
    for (const [n, fs_] of extra) bad.push(`capture holds (${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)} on ${fs_.length} page(s) (e.g. ${fs_.slice(0, 2).join(', ')}); live's raw HTML never has it: a call-tracking swap. Delete those captures, set crawl.blockHosts, re-capture`);
  } else if (name === 'empty-ids') {
    const raw = capture(site, 'raw'); need(raw.length, 'no _source/raw capture in ' + site); pagesNeeded();
    let pagesWith = 0;
    for (const f of raw) {
      const n = [...read(f).matchAll(/<[a-z][^>]*\bdata-id=""[^>]*>/gi)].filter((m) => /elementor-element/.test(m[0])).length; if (!n) continue; pagesWith++;
      const d = distFor(dist, f); if (!d) continue;
      const got = new Set([...read(d).matchAll(/\bdata-id="(fe0[0-9a-f]{3,})"/g)].map((m) => m[1])).size;
      if (got < n) bad.push(`${path.basename(f)}: live has ${n} element(s) with an empty data-id, the built page carries ${got} synthetic id(s) (fe0...): dropped by the generator (_tools/empty-ids.cjs)`);
    }
    const bare = walk(path.join(site, '_source', 'css'), (p) => p.endsWith('.css')).filter((f) => /\.elementor-element-(?![\w-])/.test(read(f)));
    if (pagesWith && bare.length && !walk(dist, (p) => /\.(css|html)$/.test(p)).some((f) => /\[data-id="fe0[0-9a-f]{3,}"\]/.test(read(f))))
      bad.push(`live CSS styles the bare class .elementor-element- (${bare.length} file(s), e.g. ${path.basename(bare[0])}) but no built CSS targets a synthetic id ([data-id="fe0..."]): those rules were dropped`);
  } else if (name === 'jquery') {
    const JQ = /\bjQuery\s*[(.]|\$\(\s*(?:document|window)\s*\)|\$\.(?:getScript|ajax|each|fn)\b/;
    // a script that DEFINES jQuery: jQuery itself, or a bundle that embeds a copy (Mailchimp's mc-validate.js ships its
    // own jQuery: a page that loads only that bundle runs jQuery code fine; a filename-only check failed it). Known
    // bundles by name (they are usually served from the vendor's host, which this file-only gate cannot read); a local
    // script by its served CONTENTS in dist (an assignment to jQuery / window.jQuery / x.jQuery).
    const JQ_FILE = /(?:^|\/)(?:jquery[^/]*|mc-validate(?:\.min)?)\.js(?:[?#]|$)/i;
    const JQ_DEF = /(?:^|[^\w$.]|\bwindow\.|[\w$]\.)jQuery\s*=(?!=)/m;
    const served = new Map();
    const definesJQ = (route, src) => {
      if (!src) return false; if (JQ_FILE.test(src)) return true; if (!isLocal(src)) return false;
      let p = src.split('#')[0].split('?')[0]; try { p = decodeURIComponent(p); } catch { /* keep */ }
      const f = path.join(dist, p.startsWith('/') ? p : path.posix.join(route, p));
      if (!served.has(f)) served.set(f, fs.existsSync(f) && fs.statSync(f).isFile() && JQ_DEF.test(read(f)));
      return served.get(f);
    };
    for (const p of pagesNeeded()) {
      const blocks = [...p.html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
      const srcs = blocks.map((m) => attrOf('<script' + m[1] + '>', 'src'));
      // deferred-script loaders (data-defer-js holding a JSON list of { src, code }): their src entries load too
      for (const m of blocks) if (/\sdata-defer-js\b/i.test(m[1])) { try { for (const it of [].concat(JSON.parse(m[2]))) if (it && it.src) srcs.push(String(it.src)); } catch { /* not a JSON list */ } }
      const code = blocks.map((m) => m[2]).join('\n') + [...p.html.matchAll(/\sdata-defer-js="([^"]*)"/gi)].map((m) => ent(m[1])).join('\n');
      if (srcs.some((s) => definesJQ(p.route, s)) || JQ_DEF.test(code)) continue;
      const m = code.match(JQ); if (m) bad.push(`${p.route}: script uses jQuery ("${m[0]}") but no script on the page defines jQuery (no jQuery file, no bundle that embeds it): it throws on the static site`);
    }
  } else if (name === 'js-links') {
    const raw = capture(site, 'raw'); need(raw.length, 'no _source/raw capture in ' + site); pagesNeeded();
    const host = ((read(raw.find((f) => /home\.html?$/.test(f)) || raw[0]).match(/<link[^>]*rel=["']canonical["'][^>]*href=["']https?:\/\/([^/"']+)/i) || [])[1] || '').replace(/^www\./, '');
    const norm = (u) => { let x = String(u).replace(/\\\//g, '/').trim(); const m = x.match(/^https?:\/\/(?:www\.)?([^/]+)(\/.*)?$/i); if (m && host && m[1].toLowerCase() === host.toLowerCase()) x = m[2] || '/'; return x.replace(/\/$/, '').toLowerCase() || '/'; };
    for (const f of raw) {
      const links = []; for (const m of read(f).matchAll(/\sdata-(premium|ha)-element-link="([^"]*)"/gi)) { try { const j = JSON.parse(ent(m[2])); const u = (j.link && j.link.url) || j.href || j.url; if (u) links.push(u); } catch { /* not JSON */ } }
      if (!links.length) continue; const d = distFor(dist, f); if (!d) continue;
      const hrefs = new Set([...read(d).matchAll(/<a\b[^>]*\shref="([^"]*)"/gi)].map((m) => norm(ent(m[1]))));
      for (const u of new Set(links)) if (!hrefs.has(norm(u))) bad.push(`${path.basename(f)}: live links a container to ${u} by addon JS only; the built page has no <a href> to it`);
    }
  } else if (name === 'image-links') {
    for (const p of pagesNeeded()) for (const m of p.html.matchAll(/<a\b[^>]*\shref="[^"]+\.(?:jpe?g|png|webp|gif|avif)(?:\?[^"]*)?"[^>]*>/gi)) {
      if (/\sdata-(?:glb|zlb)\b|data-elementor-open-lightbox="no"|\sdownload\b|magnific|lightbox|fancybox|\sdata-lightbox/i.test(m[0])) continue; /* a link a lightbox script opens (Premium gallery: pa-gallery-magnific-image) is not a bare image link */ bad.push(`${p.route}: ${m[0].slice(0, 120)} opens the bare image file (no lightbox)`); break;
    }
  } else if (name === 'zero-byte') {
    need(fs.existsSync(dist), 'no ' + dist + ': build first');
    for (const d of [dist, path.join(site, 'public'), path.join(site, 'src', 'assets')]) for (const f of walk(d, (p) => !/(^|[\\/])\.(gitkeep|keep|nojekyll|gitignore)$/.test(p))) if (fs.statSync(f).size === 0) bad.push(`${path.relative(site, f)} is 0 bytes`);
  } else if (name === 'local-assets') {
    const miss = new Map(); const add = (u, where) => (miss.get(u) || miss.set(u, []).get(u)).push(where);
    for (const p of pagesNeeded()) { for (const u of htmlRefs(p.html)) if (isLocal(u) && !resolves(dist, p.route, u)) add(u, p.route); if (/<img\b[^>]*\ssrc="\s*"/i.test(p.html)) add('<img src=""> (an image field whose upload is dead: NewEra N3)', p.route); }
    for (const f of walk(dist, (x) => x.endsWith('.css'))) { const r = '/' + path.relative(dist, f).replace(/\\/g, '/'); for (const u of cssUrls(read(f))) if (isLocal(u) && !resolves(dist, r, u)) add(u, r); }
    for (const [u, w] of miss) bad.push(`${u} is referenced by ${w.length} file(s) (e.g. ${w.slice(0, 2).join(', ')}) but is not in dist`);
  } else if (name === 'wp-assets') {
    const files = walk(dist, (x) => /\.(html|css)$/.test(x)); need(files.some((f) => f.endsWith('.html')), 'no built pages in ' + dist + ': build first');
    const hits = new Map();
    for (const f of files) { const r = '/' + path.relative(dist, f).replace(/\\/g, '/').replace(/index\.html$/, ''); for (const m of read(f).matchAll(/((?:https?:)?\/\/[^\s"'()<>]+)?(\/wp-content\/(?:plugins|themes)\/[^\s"'()<>?#]+)/gi)) { if (!m[1] && resolves(dist, r, m[2])) continue; const k = (m[1] || '') + m[2]; (hits.get(k) || hits.set(k, []).get(k)).push(r); } }
    for (const [u, w] of hits) bad.push(`${u} loaded by ${new Set(w).size} file(s) (e.g. ${[...new Set(w)].slice(0, 2).join(', ')}): WordPress plugin/theme asset that dies with the old host; self-host it (/vendor/...)`);
  } else if (name === 'fragments') {
    const ps = pagesNeeded(); const ids = new Map(ps.map((p) => [p.route, new Set([...p.html.matchAll(/\s(?:id|name)="([^"]+)"/g)].map((m) => m[1]))]));
    const host = ((ps.find((p) => p.route === '/') || ps[0]).html.match(/<link[^>]*rel="canonical"[^>]*href="https?:\/\/([^/"]+)/i) || [])[1];
    const miss = new Map();
    for (const p of ps) {
      const body = p.html.replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1>/gi, ' ');
      for (const m of body.matchAll(/<a\b[^>]*\shref="([^"]*#[^"]+)"/gi)) {
        let href = ent(m[1]); const abs = href.match(/^https?:\/\/([^/]+)(\/[^#]*)?(#.*)$/i); if (abs) { if (!host || abs[1].replace(/^www\./, '') !== host.replace(/^www\./, '')) continue; href = (abs[2] || '/') + abs[3]; }
        if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//')) continue;
        let [pth, frag] = [href.slice(0, href.indexOf('#')), href.slice(href.indexOf('#') + 1)]; try { frag = decodeURIComponent(frag); } catch { /* keep */ }
        if (!frag || frag === 'top' || /^(elementor-action|elementor-toc__heading-anchor-|!|\/|:~:)|[=&]/.test(frag)) continue; // TOC anchors are written by the TOC script at run time
        let route = pth ? (pth.startsWith('/') ? pth : path.posix.join(p.route, pth)).split('?')[0] : p.route; if (!route.endsWith('/') && !/\.\w+$/.test(route)) route += '/';
        const set = ids.get(route); if (!set || set.has(frag)) continue; const k = `${route}#${frag}`; (miss.get(k) || miss.set(k, new Set()).get(k)).add(p.route);
      }
    }
    for (const [k, s] of miss) bad.push(`${k}: no element with that id on the target page (linked from ${s.size} page(s), e.g. ${[...s].slice(0, 2).join(', ')})`);
  } else if (name === 'mega-stretch') {
    const ps = pagesNeeded(); const jsRecompute = walk(dist, (x) => /\.m?js$/.test(x)).some((f) => /setProperty\(\s*['"]--stretch-left/.test(read(f)));
    for (const p of ps) { const m = p.html.match(/--stretch-left:\s*(-?(?:\d*\.)?\d+)px/); if (!m || Number(m[1]) === 0) continue; if (jsRecompute || /setProperty\(\s*['"]--stretch-left/.test(p.html)) continue; bad.push(`${p.route}: --stretch-left frozen at ${m[1]}px from the capture and nothing recomputes it: full-width mega panels sit off-screen at other widths`); }
  } else if (name === 'gate-inputs') {
    const tools = ['_tools', 'scripts'].flatMap((d) => walk(path.join(site, d), (p) => /\.(c|m)?js$/.test(p) && !/[\\/]data[\\/]/.test(p))); need(tools.length, 'no _tools or scripts in ' + site);
    for (const f of tools) { const s = read(f); if (/\bhttps?\.get\(/.test(s) && !/statusCode|\.status\b|\.ok\b/.test(s)) bad.push(`${path.relative(site, f)}: fetches with http(s).get and never checks the status: a firewall/403 page is read as the input and the check can pass on nothing (Dr. Chow C9)`); }
    const st = path.join(site, '_qa', 'SELFTEST.md');
    if (fs.existsSync(st)) { const t = read(st); const rows = t.split('\n').filter((l) => /^\|.*\|\s*\**MISSED\**\s*\|/.test(l)); for (const l of rows) bad.push(`_qa/SELFTEST.md: plant ${l.split('|')[1].trim()} MISSED: that kit check cannot fail on this site, its PASS means nothing (refit the plant)`); }
    else if (fs.existsSync(path.join(site, '_qa', 'REPORT.md'))) bad.push('_qa/REPORT.md exists but _qa/SELFTEST.md does not: the kit checks were never proven able to fail on this site');
  } else if (name === 'coverage') {
    const tool = path.join(site, '_tools', 'content-coverage.cjs'); need(fs.existsSync(tool), 'no _tools/content-coverage.cjs in ' + site);
    const r = cp.spawnSync(process.execPath, [tool], { cwd: site, encoding: 'utf8', timeout: 600000 }); const out = (r.stdout || '') + (r.stderr || '');
    const n = out.match(/(\d+) pages compared/); if (!n) bad.push('content-coverage printed no "N pages compared" line: ' + out.trim().split('\n').slice(-2).join(' | '));
    else if (+n[1] === 0) bad.push('content-coverage compared 0 pages (no capture matched a built page): a pass on nothing');
    if (r.status !== 0) bad.push('content-coverage failed: ' + out.trim().split('\n').filter((l) => /SHORT|FAIL|Error/.test(l)).slice(0, 5).join(' | '));
  } else throw new Error('unknown --check ' + name + ' (one of ' + CHECKS.join(', ') + ')');
  return bad;
}

if (process.argv.includes('--selftest')) {
  // each defect planted alone into an otherwise clean parity site, as it appeared on NewEra / Dr. Chow 2026-12-12
  const PH = '(703) 555-0142', TRK = '(571) 234-6677';
  const page = (body = '', head = '') => `<!DOCTYPE html><html><head><link rel="canonical" href="https://client.com/x/">${head}</head><body><h1>Hi</h1>${body}<a href="tel:7035550142">${PH}</a></body></html>`;
  const base = () => ({
    '_source/raw/home.html': '<html><head><link rel="canonical" href="https://client.com/"></head><body><div class="elementor-element elementor-element-" data-id=""><h1>Blog</h1></div><a href="tel:7035550142">' + PH + '</a><div data-premium-element-link="{&quot;link&quot;:{&quot;url&quot;:&quot;https:\\/\\/mavan.agency\\/&quot;}}"><img alt="MAVAN"></div></body></html>',
    '_source/html/home.html': page(), '_source/css/post-1.css': '.elementor-1 .elementor-element.elementor-element- h1{margin:0}',
    '_tools/crawl.cjs': "const BLOCK = (CR.blockHosts || []); await page.goto(u); fs.writeFileSync('_source/html/' + s, await page.content());",
    '_tools/fetch.cjs': "const r = await fetch(u); if (r.status !== 200) throw 1;", '_tools/content-coverage.cjs': "console.log('content-coverage: 3 pages compared, 0 with under 80% of live main text')",
    'dist/index.html': page('<div data-id="fe00001"><a href="/about/#team">Team</a><a href="https://mavan.agency/">MAVAN</a><a href="/img/a.jpg" data-glb="g">A</a><link rel="stylesheet" href="/vendor/x.css"><style>[data-id="fe00001"] h1{margin:0}.m{mask-image:url(/vendor/elementor/circle.svg)}</style><nav style="--stretch-width:1440px;--stretch-left:-388px"></nav><script>w.style.setProperty(\'--stretch-left\', 0)</script></div>'),
    'dist/about/index.html': page('<section id="team"></section>'), 'dist/vendor/x.css': 'a{background:url(../img/a.jpg)}', 'dist/img/a.jpg': 'JPEG', 'dist/vendor/elementor/circle.svg': '<svg/>',
    'public/img/a.jpg': 'JPEG',
  });
  const mk = (over = {}) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-dist-')); for (const [p, c] of Object.entries({ ...base(), ...over })) { if (c === null) continue; const f = path.join(d, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, c); } return d; };
  const plants = {
    'capture-trackers': [{ '_source/html/home.html': page(`<a href="tel:5712346677">${TRK}</a>`) }, { '_tools/crawl-404.cjs': "await page.goto(u + '/404'); fs.writeFileSync('_source/html/404.html', await page.content());" }],
    'empty-ids': [{ 'dist/index.html': page('<h1>Blog</h1><a href="/about/#team">x</a><a href="https://mavan.agency/">M</a>') }, { 'dist/index.html': page('<div data-id="fe00001"><a href="/about/#team">x</a><a href="https://mavan.agency/">M</a></div>') }],
    jquery: [{ 'dist/about/index.html': page('<section id="team"></section><script>jQuery(function($){ $(".chat").css("bottom", 90); });</script>') }, { 'dist/about/index.html': page('<section id="team"></section><div data-defer-js="$(document).ready(function(){})"></div>') }, { 'dist/js/other.js': 'jQuery(".x").hide();', 'dist/about/index.html': page('<section id="team"></section><script src="/js/other.js"></script><script>jQuery(function($){ $(".chat").css("bottom", 90); });</script>') }],
    'js-links': [{ 'dist/index.html': page('<div data-id="fe00001"><a href="/about/#team">x</a><img alt="MAVAN"></div>') }],
    'image-links': [{ 'dist/about/index.html': page('<section id="team"></section><div class="swiper-slide"><a href="/img/a.jpg"><img src="/img/a.jpg" alt="a"></a></div>') }],
    'zero-byte': [{ 'public/img/empty.webp': '' }, { 'dist/img/b.jpg': '' }],
    'local-assets': [{ 'dist/vendor/x.css': null }, { 'dist/img/a.jpg': null }, { 'dist/about/index.html': page('<section id="team"></section><div class="card"><img src="" alt=""></div>') }],
    'wp-assets': [{ 'dist/about/index.html': page('<section id="team"></section><style>img{-webkit-mask-image:url( https://client.com/wp-content/plugins/elementor/assets/mask-shapes/circle.svg )}</style>') }, { 'dist/vendor/x.css': 'a{background:url(/wp-content/themes/hello/x.png)}' }],
    fragments: [{ 'dist/about/index.html': page('<section id="faq"></section>') }],
    'mega-stretch': [{ 'dist/index.html': page('<div data-id="fe00001"><a href="/about/#team">x</a><a href="https://mavan.agency/">M</a><nav style="--stretch-width:1440px;--stretch-left:-388.29px"></nav></div>') }],
    'gate-inputs': [{ '_tools/inline-scripts.cjs': "const get = (u) => new Promise((res) => https.get(u, (r) => { let d = ''; r.on('data', (c) => (d += c)); r.on('end', () => res(d)); }));" }, { '_qa/SELFTEST.md': '| Plant | Result |\n|---|---|\n| heading-left | **MISSED** |\n| hero | CAUGHT |' }, { '_qa/REPORT.md': '# kit report' }],
    coverage: [{ '_tools/content-coverage.cjs': "console.log('content-coverage: 0 pages compared, 0 with under 80% of live main text')" }, { '_tools/content-coverage.cjs': "console.log('SHORT /blog/x/  ours 900 chars, live 8000 (11%)'); console.log('content-coverage: 3 pages compared, 1 with under 80%'); process.exit(1)" }],
  };
  // pass plants: a correct site that a too-strict check would flag (each must report 0 problems)
  const passes = {
    jquery: [
      // a served bundle that embeds jQuery (no jQuery file name): read by its contents
      { 'dist/js/vendor-bundle.js': '!function(e,t){e.jQuery=e.$=t()}(window,function(){return function(){}});', 'dist/about/index.html': page('<section id="team"></section><script src="/js/vendor-bundle.js"></script><script>jQuery(function($){ $(".chat").css("bottom", 90); });</script>') },
      // Mailchimp's mc-validate.js (embeds jQuery) through a deferred-script loader, served from the vendor host
      { 'dist/about/index.html': page('<section id="team"></section><script type="text/plain" data-defer-js>[{"src":"//s3.amazonaws.com/downloads.mailchimp.com/js/mc-validate.js","code":"","attrs":""},{"src":"","code":"(function($) {window.fnames = new Array();}(jQuery));var $mcj = jQuery.noConflict(true);","attrs":""}]</script>') },
    ],
  };
  // the empty-input rule: each check must refuse (exit 2) when its input is missing, never pass on nothing
  const empty = { 'capture-trackers': { '_source/html/home.html': null }, 'empty-ids': { '_source/raw/home.html': null }, jquery: { 'dist/index.html': null, 'dist/about/index.html': null }, 'js-links': { '_source/raw/home.html': null }, 'image-links': { 'dist/index.html': null, 'dist/about/index.html': null }, 'local-assets': { 'dist/index.html': null, 'dist/about/index.html': null }, 'wp-assets': { 'dist/index.html': null, 'dist/about/index.html': null }, fragments: { 'dist/index.html': null, 'dist/about/index.html': null }, 'mega-stretch': { 'dist/index.html': null, 'dist/about/index.html': null }, 'gate-inputs': { '_tools/crawl.cjs': null, '_tools/fetch.cjs': null, '_tools/content-coverage.cjs': null }, coverage: { '_tools/content-coverage.cjs': null } };
  const tmp = []; const site = (o) => { const d = mk(o); tmp.push(d); return d; };
  const res = (name, d) => { try { return run(name, d); } catch (e) { if (e instanceof NoInput) return 'NOINPUT'; throw e; } };
  let ok = true; const clean = site({});
  for (const name of CHECKS) {
    const c = res(name, clean); const cleanOk = Array.isArray(c) && c.length === 0; if (!cleanOk) console.log('   clean site flagged:', c);
    const caught = plants[name].map((o) => { const r = res(name, site(o)); return Array.isArray(r) && r.length > 0; });
    let emptyOk = true; if (empty[name]) emptyOk = res(name, site(empty[name])) === 'NOINPUT'; else if (name === 'zero-byte') { const d = site({}); fs.rmSync(path.join(d, 'dist'), { recursive: true }); emptyOk = res(name, d) === 'NOINPUT'; }
    const passed = (passes[name] || []).map((o) => { const r = res(name, site(o)); if (!(Array.isArray(r) && r.length === 0)) console.log('   pass plant flagged:', r); return Array.isArray(r) && r.length === 0; });
    const pass = cleanOk && caught.every(Boolean) && passed.every(Boolean) && emptyOk; ok = ok && pass;
    console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}: ${caught.length} plant(s) ${caught.map((x) => (x ? 'CAUGHT' : 'MISSED')).join('/')}${passed.length ? `, ${passed.length} pass plant(s) ${passed.map((x) => (x ? 'passes' : 'FLAGGED')).join('/')}` : ''}, clean ${cleanOk ? 'passes' : 'FLAGGED'}, empty input ${emptyOk ? 'refused' : 'PASSED (wrong)'}`);
  }
  for (const d of tmp) fs.rmSync(d, { recursive: true, force: true });
  console.log(ok ? '\nparity-dist selftest: every plant caught, clean site passes, empty input refused' : '\nparity-dist SELFTEST FAILED'); process.exit(ok ? 0 : 1);
}

const site = process.argv[2], name = arg('check');
if (!site || site.startsWith('--') || !name) { console.error('usage: parity-dist.cjs "<site dir>" --check <' + CHECKS.join('|') + '>   or  --selftest'); process.exit(2); }
let bad; try { bad = run(name, path.resolve(site), arg('dist', 'dist')); } catch (e) { if (e instanceof NoInput) { console.error(`${name}: NO INPUT: ${e.message} (an empty input is a failure, not a pass)`); process.exit(2); } throw e; }
console.log(`${name}: ${bad.length} problem(s)`); bad.slice(0, 15).forEach((b) => console.log('  ' + b)); if (bad.length > 15) console.log(`  ... and ${bad.length - 15} more`);
process.exit(bad.length ? 1 : 0);

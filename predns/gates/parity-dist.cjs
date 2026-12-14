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
 * Added 2026-12-13 (Glow G1-G40, NewEra N21-N33, Dr. Chow C46-C52):
 *   sticky            every element live makes sticky (data-settings "sticky": top|bottom) carries data-sticky on the built page,
 *                     or an entry in its #stkmap (a sticky WIDGET never stuck: only containers were ported; G30, PD-475)
 *   anim-devices      an element whose live entrance animation is "none" on tablet or mobile has that "none" in its #rvmap entry
 *                     (a desktop-only slide-in played on phones and widened the page; G28, PD-476)
 *   tab-titles        nested-tab titles keep live's icon and inner markup (<h3> in the title text) (G34, N23, PD-477)
 *   page-css          every Elementor post-<id>.css a captured page links is in the capture (_source/css): a page added after
 *                     the CSS fetch built unstyled with no warning (G37, PD-478)
 *   body-classes      every <body> class live's captured CSS references (page-<slug>, wp-embed-responsive...) is on the built
 *                     page's <body>: an allow-list dropped them and every rule keyed on them was inert (C50, PD-479)
 *   defer-data-scripts no deferred html-widget script holder holds DATA (JSON-LD and other JSON): the loader ran it as
 *                     JavaScript ("Unexpected token ':'"; N29, PD-480)
 *   renamed-classes   a served script selects a class the build renamed or never prints (.elementor-button, -heading-title,
 *                     -icon, .elementor-element-<id>) on a page where no element carries it; and CSS that styles "svg/i inside
 *                     .ico" where every .ico IS the svg (G36, N26, C48; PD-424)
 *   (empty-ids also fails on a glued compound "body:not(.rtl):is([data-id=fe0...])": the descendant space was lost; N24)
 */
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const CHECKS = ['capture-trackers', 'empty-ids', 'jquery', 'js-links', 'image-links', 'zero-byte', 'local-assets', 'wp-assets', 'fragments', 'mega-stretch', 'gate-inputs', 'coverage', 'sticky', 'anim-devices', 'tab-titles', 'page-css', 'body-classes', 'defer-data-scripts', 'renamed-classes'];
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

// Elementor elements in live's raw HTML with their data-settings: [{ id, s }]
const rawSettings = (h) => { const out = []; for (const m of h.matchAll(/<[a-z][^>]*\sdata-settings=[^>]*>/gi)) { const id = attrOf(m[0], 'data-id'); if (!id) continue; try { out.push({ id, s: JSON.parse(attrOf(m[0], 'data-settings') || '{}') }); } catch { /* not JSON */ } } return out; };
const jsonScript = (h, id) => { const m = h.match(new RegExp('<script[^>]*\\sid="' + id + '"[^>]*>([\\s\\S]*?)<\\/script>', 'i')); if (!m) return null; try { return JSON.parse(m[1]); } catch { return null; } };
const tagWithId = (h, id) => (h.match(new RegExp('<[a-z][^>]*\\sdata-id="' + id + '"[^>]*>', 'i')) || [])[0] || '';
const tabHeadings = (h) => [...h.matchAll(/class="e-n-tabs-heading"[\s\S]*?(?=class="e-n-tabs-content"|$)/g)].map((m) => m[0]);
const bodyClasses = (h) => new Set(((h.match(/<body\b[^>]*\sclass="([^"]*)"/i) || [])[1] || '').split(/\s+/).filter(Boolean));
const noScripts = (h) => h.replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, ' ');
const classTokens = (h) => { const s = new Set(); for (const m of noScripts(h).matchAll(/\sclass="([^"]*)"/gi)) for (const c of m[1].split(/\s+/)) if (c) s.add(c); return s; };
// code a page runs: inline scripts (not data types), and the deferred html-widget holders (a JSON list of { src, code } or code in place)
const pageCode = (h) => { const out = []; for (const m of h.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) { const a = m[1]; if (/\ssrc=/i.test(a)) continue;
  if (/data-defer-js/i.test(a)) { let list = null; try { const j = JSON.parse(m[2]); if (Array.isArray(j) && j.every((x) => x && typeof x === 'object' && 'code' in x)) list = j; } catch { /* code in place */ } if (list) { for (const x of list) if (!x.src) out.push({ code: String(x.code || ''), holder: true }); } else if (!/data-js-src/i.test(a)) out.push({ code: m[2], holder: true }); continue; }
  const ty = (a.match(/\stype=["']([^"']*)["']/i) || [])[1]; if (ty && !/^(text\/javascript|application\/javascript|module)$/i.test(ty)) continue; out.push({ code: m[2], holder: false, module: /^module$/i.test(ty || '') }); } return out; };
const isData = (c) => { const x = String(c).trim(); if (!/^[[{]/.test(x)) return false; try { JSON.parse(x); return true; } catch { return false; } };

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
    // a descendant-position empty id glued onto the compound before it ("body:not(.rtl) .x-" -> "body:not(.rtl):is([data-id=fe0..])"):
    // the rule then never matches (NewEra N24: blog pagination margins lost). The generator must write "*:is(...)" there
    for (const f of walk(dist, (p) => /\.(css|html)$/.test(p))) { const m = read(f).match(/\b(?:body|html)\b[^\s{},>+~]*:is\(\[data-id="fe0[0-9a-f]{3,}"/); if (m) { bad.push(`${path.relative(dist, f)}: "${m[0].slice(0, 80)}": a synthetic-id selector glued onto the compound before it (descendant space lost): it never matches`); break; } }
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
  } else if (name === 'sticky') {
    const raw = capture(site, 'raw'); need(raw.length, 'no _source/raw capture in ' + site); pagesNeeded();
    for (const f of raw) { const st = rawSettings(read(f)).filter((x) => /^(top|bottom)$/.test(x.s.sticky || '')); if (!st.length) continue; const d = distFor(dist, f); if (!d) continue; const h = read(d); const sm = jsonScript(h, 'stkmap') || {};
      for (const x of st) { const tag = tagWithId(h, x.id); if (!tag) continue; /* element not built (dropped or merged): coverage gates own that */ if (!/\sdata-sticky=/.test(tag) && !sm[x.id]) bad.push(`${path.basename(f)}: live makes element ${x.id} sticky (${x.s.sticky}); the built element has no data-sticky and no #stkmap entry: it scrolls away`); } }
  } else if (name === 'anim-devices') {
    const raw = capture(site, 'raw'); need(raw.length, 'no _source/raw capture in ' + site); pagesNeeded();
    for (const f of raw) { const list = rawSettings(read(f)).filter((x) => { const s = x.s; const a = s._animation || s.animation; return a && a !== 'none' && [s._animation_tablet, s.animation_tablet, s._animation_mobile, s.animation_mobile].includes('none'); }); if (!list.length) continue;
      const d = distFor(dist, f); if (!d) continue; const rv = jsonScript(read(d), 'rvmap') || {};
      for (const { id, s } of list) { const v = rv[id]; if (!v) continue; const tNone = (s._animation_tablet || s.animation_tablet) === 'none', mNone = (s._animation_mobile || s.animation_mobile) === 'none';
        if ((tNone && v[3] !== 'none') || (mNone && v[4] !== 'none' && !(tNone && !v[4] && v[3] === 'none'))) bad.push(`${path.basename(f)}: element ${id} animates on desktop only on live (${tNone ? 'tablet' : ''}${tNone && mNone ? '+' : ''}${mNone ? 'mobile' : ''}: none); its #rvmap entry ${JSON.stringify(v)} plays the animation there too`); } }
  } else if (name === 'tab-titles') {
    const raw = capture(site, 'raw'); need(raw.length, 'no _source/raw capture in ' + site); pagesNeeded();
    const count = (h) => { let icons = 0, markup = 0; for (const b of tabHeadings(h)) { icons += (b.match(/class="e-n-tab-icon"[^>]*>\s*<(?:svg|i)\b/g) || []).length; markup += (b.match(/class="e-n-tab-title-text"[^>]*>\s*<(?:h[1-6]|strong|b|em|p)\b/g) || []).length; } return { icons, markup }; };
    for (const f of raw) { const r = count(read(f)); if (!r.icons && !r.markup) continue; const d = distFor(dist, f); if (!d) continue; const o = count(read(d));
      if (o.icons < r.icons) bad.push(`${path.basename(f)}: live's nested-tab titles carry ${r.icons} icon(s), the built titles ${o.icons}`);
      if (o.markup < r.markup) bad.push(`${path.basename(f)}: live's nested-tab title text holds markup (${r.markup} title(s), e.g. <h3>) the built titles lost (${o.markup}): the page CSS that styles it has nothing to hit`); }
  } else if (name === 'page-css') {
    const raw = capture(site, 'raw'); need(raw.length, 'no _source/raw capture in ' + site); const css = walk(path.join(site, '_source', 'css'), (p) => p.endsWith('.css')).map((p) => path.basename(p)); need(css.length, 'no _source/css capture in ' + site);
    const miss = new Map(); for (const f of raw) for (const m of read(f).matchAll(/\/elementor\/css\/(post-\d+)\.css/g)) if (!css.some((c) => c.endsWith(m[1] + '.css'))) (miss.get(m[1]) || miss.set(m[1], new Set()).get(m[1])).add(path.basename(f));
    for (const [p, s] of miss) bad.push(`${p}.css is linked by ${s.size} captured page(s) (e.g. ${[...s].slice(0, 2).join(', ')}) but not in _source/css: those pages build unstyled (re-run the CSS fetch)`);
  } else if (name === 'body-classes') {
    const raw = capture(site, 'raw'); need(raw.length, 'no _source/raw capture in ' + site); pagesNeeded();
    const refs = new Set(); for (const f of [...walk(path.join(site, '_source', 'css'), (p) => p.endsWith('.css')), path.join(site, '_source', 'custom.css')]) { if (!fs.existsSync(f)) continue; for (const m of read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.(-?[_a-zA-Z][-\w]*)/g)) refs.add(m[1]); }
    need(refs.size, 'no captured CSS in ' + site + '/_source');
    const lost = new Map(); for (const f of raw) { const want = [...bodyClasses(read(f))].filter((c) => refs.has(c)); if (!want.length) continue; const d = distFor(dist, f); if (!d) continue; const have = bodyClasses(read(d)); for (const c of want) if (!have.has(c)) (lost.get(c) || lost.set(c, []).get(c)).push(path.basename(f)); }
    for (const [c, fs_] of lost) bad.push(`body class "${c}" (live's CSS keys rules on it) missing on ${fs_.length} built page(s), e.g. ${fs_.slice(0, 2).join(', ')}: every rule scoped to it is inert`);
  } else if (name === 'defer-data-scripts') {
    for (const p of pagesNeeded()) { const hit = pageCode(p.html).find((x) => x.holder && isData(x.code)); if (hit) bad.push(`${p.route}: a deferred html-widget script holds data, not code ("${hit.code.trim().slice(0, 50)}..."): the loader runs it as JavaScript and it throws`); }
  } else if (name === 'renamed-classes') {
    // a script that names OUR class beside live's (".elementor-button, .eb"; [data-id="x"] for .elementor-element-x) works: not flagged
    const OURS = { 'elementor-button': /\.eb(?![-\w])/, 'elementor-button-content-wrapper': /\.eb(?![-\w])/, 'elementor-button-text': /\.ebt(?![-\w])/, 'elementor-button-icon': /\.ico(?![-\w])/, 'elementor-heading-title': /\.ht(?![-\w])/, 'elementor-icon': /\.z?icn(?![-\w])/ };
    const oursToo = (c, code) => { const id = (c.match(/^elementor-element-([0-9a-f]+)$/) || [])[1]; return id ? new RegExp('data-id=\\\\?["\']?' + id).test(code) : !!(OURS[c] && OURS[c].test(code)); };
    const SEL = /\.(elementor-button(?:-text|-icon|-content-wrapper)?|elementor-heading-title|elementor-icon|elementor-element-[0-9a-f]{7,8})(?![-\w])/g;
    const cssFiles = walk(dist, (x) => x.endsWith('.css')).map(read).join('\n'); let icoCss = false;
    for (const p of pagesNeeded()) {
      const have = classTokens(p.html); const miss = new Set();
      // the build's own component scripts (Astro inlines them as type=module) select live's markup inside their own widget and stop
      // when it is absent; the ported ones (site liveScripts, html-widget holders) are classic scripts
      for (const { code } of pageCode(p.html).filter((x) => !x.module)) for (const m of code.matchAll(SEL)) if (!have.has(m[1]) && !oursToo(m[1], code)) miss.add(m[1]);
      if (miss.size) bad.push(`${p.route}: a served script selects .${[...miss].slice(0, 3).join(', .')} but no element on the page carries ${miss.size > 1 ? 'those classes' : 'that class'} (renamed by the build or never printed): it finds nothing or throws`);
      if (!icoCss) { const icos = [...noScripts(p.html).matchAll(/<([a-z]+)\b[^>]*\sclass="(?:[^"]*\s)?ico(?:\s[^"]*)?"/gi)].map((m) => m[1].toLowerCase()); const styles = [...p.html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n') + cssFiles;
        if (icos.length && icos.every((x) => x === 'svg') && /\.ico\s*>?\s*(?:svg|i)(?![-\w])/.test(styles)) { icoCss = true; bad.push(`${p.route}: CSS styles "svg/i inside .ico", but every .ico on the page IS the svg: the rule (live's ".elementor-button-icon svg") matches nothing`); } }
    }
  } else throw new Error('unknown --check ' + name + ' (one of ' + CHECKS.join(', ') + ')');
  return bad;
}

if (process.argv.includes('--selftest')) {
  // each defect planted alone into an otherwise clean parity site, as it appeared on NewEra / Dr. Chow 2026-12-12
  const PH = '(703) 555-0142', TRK = '(571) 234-6677';
  const TABS = (icon, title) => `<div class="e-n-tabs"><div class="e-n-tabs-heading" role="tablist"><button class="e-n-tab-title">${icon}<span class="e-n-tab-title-text">${title}</span></button></div><div class="e-n-tabs-content"></div></div>`;
  const SVC_RAW = '<div class="elementor-element" data-id="5a1b2c3" data-settings="{&quot;sticky&quot;:&quot;top&quot;,&quot;sticky_offset&quot;:150}"></div><div class="elementor-element" data-id="5a1b2c4" data-settings="{&quot;_animation&quot;:&quot;fadeInRight&quot;,&quot;_animation_mobile&quot;:&quot;none&quot;}"></div>' + TABS('<span class="e-n-tab-icon"><svg viewBox="0 0 1 1"></svg></span>', '<h3>One</h3>');
  const svc = (o = {}) => `<!DOCTYPE html><html><head><link rel="canonical" href="https://client.com/services/"></head><body class="${o.body ?? 'page-template-default page-services'}"><h1>S</h1>${o.sticky ?? '<div data-id="5a1b2c3" data-sticky="top"></div>'}<div data-id="5a1b2c4"></div>${o.tabs ?? TABS('<span class="e-n-tab-icon"><svg viewBox="0 0 1 1"></svg></span>', '<h3>One</h3>')}<span class="eb"><svg class="ico"></svg><span class="ebt">Go</span></span>${o.rv ?? '<script type="application/json" id="rvmap">{"5a1b2c4":["fadeInRight",1.25,0,"","none"]}</script>'}<script>document.querySelectorAll('.eb').forEach((b) => b.blur());</script>${o.defer ?? '<script type="text/plain" data-defer-js>[{"src":"","code":"console.log(1)","attrs":""}]</script>'}${o.extra ?? ''}</body></html>`;
  const page = (body = '', head = '') => `<!DOCTYPE html><html><head><link rel="canonical" href="https://client.com/x/">${head}</head><body><h1>Hi</h1>${body}<a href="tel:7035550142">${PH}</a></body></html>`;
  const base = () => ({
    '_source/raw/home.html': '<html><head><link rel="canonical" href="https://client.com/"></head><body><div class="elementor-element elementor-element-" data-id=""><h1>Blog</h1></div><a href="tel:7035550142">' + PH + '</a><div data-premium-element-link="{&quot;link&quot;:{&quot;url&quot;:&quot;https:\\/\\/mavan.agency\\/&quot;}}"><img alt="MAVAN"></div></body></html>',
    '_source/html/home.html': page(), '_source/css/post-1.css': '.elementor-1 .elementor-element.elementor-element- h1{margin:0}',
    '_tools/crawl.cjs': "const BLOCK = (CR.blockHosts || []); await page.goto(u); fs.writeFileSync('_source/html/' + s, await page.content());",
    '_tools/fetch.cjs': "const r = await fetch(u); if (r.status !== 200) throw 1;", '_tools/content-coverage.cjs': "console.log('content-coverage: 3 pages compared, 0 with under 80% of live main text')",
    'dist/index.html': page('<div data-id="fe00001"><a href="/about/#team">Team</a><a href="https://mavan.agency/">MAVAN</a><a href="/img/a.jpg" data-glb="g">A</a><link rel="stylesheet" href="/vendor/x.css"><style>[data-id="fe00001"] h1{margin:0}.m{mask-image:url(/vendor/elementor/circle.svg)}</style><nav style="--stretch-width:1440px;--stretch-left:-388px"></nav><script>w.style.setProperty(\'--stretch-left\', 0)</script></div>'),
    'dist/about/index.html': page('<section id="team"></section>'), 'dist/vendor/x.css': 'a{background:url(../img/a.jpg)}', 'dist/img/a.jpg': 'JPEG', 'dist/vendor/elementor/circle.svg': '<svg/>',
    'public/img/a.jpg': 'JPEG',
    // a second page for the 2026-12-13 checks: a sticky widget, a desktop-only animation, a nested-tabs title with an icon and <h3>,
    // a body class live's Additional CSS keys on, a deferred html-widget script, a script that selects our own button class
    '_source/raw/services.html': '<html><head><link rel="stylesheet" href="https://client.com/wp-content/uploads/elementor/css/post-1.css?ver=3"></head><body class="page-template-default page-services wp-embed-responsive">' + SVC_RAW + '</body></html>',
    '_source/custom.css': '/* Additional CSS */ .page-services .card{border:1px solid}',
    'dist/services/index.html': svc(),
  });
  const mk = (over = {}) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-dist-')); for (const [p, c] of Object.entries({ ...base(), ...over })) { if (c === null) continue; const f = path.join(d, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, c); } return d; };
  const plants = {
    'capture-trackers': [{ '_source/html/home.html': page(`<a href="tel:5712346677">${TRK}</a>`) }, { '_tools/crawl-404.cjs': "await page.goto(u + '/404'); fs.writeFileSync('_source/html/404.html', await page.content());" }],
    'empty-ids': [{ 'dist/about/index.html': page('<section id="team"></section><style>body:not(.rtl):is([data-id="fe00001"], [data-id="fe00002"]) .page-numbers{margin:5px}</style>') }, { 'dist/index.html': page('<h1>Blog</h1><a href="/about/#team">x</a><a href="https://mavan.agency/">M</a>') }, { 'dist/index.html': page('<div data-id="fe00001"><a href="/about/#team">x</a><a href="https://mavan.agency/">M</a></div>') }],
    jquery: [{ 'dist/about/index.html': page('<section id="team"></section><script>jQuery(function($){ $(".chat").css("bottom", 90); });</script>') }, { 'dist/about/index.html': page('<section id="team"></section><div data-defer-js="$(document).ready(function(){})"></div>') }, { 'dist/js/other.js': 'jQuery(".x").hide();', 'dist/about/index.html': page('<section id="team"></section><script src="/js/other.js"></script><script>jQuery(function($){ $(".chat").css("bottom", 90); });</script>') }],
    'js-links': [{ 'dist/index.html': page('<div data-id="fe00001"><a href="/about/#team">x</a><img alt="MAVAN"></div>') }],
    'image-links': [{ 'dist/about/index.html': page('<section id="team"></section><div class="swiper-slide"><a href="/img/a.jpg"><img src="/img/a.jpg" alt="a"></a></div>') }],
    'zero-byte': [{ 'public/img/empty.webp': '' }, { 'dist/img/b.jpg': '' }],
    'local-assets': [{ 'dist/vendor/x.css': null }, { 'dist/img/a.jpg': null }, { 'dist/about/index.html': page('<section id="team"></section><div class="card"><img src="" alt=""></div>') }],
    'wp-assets': [{ 'dist/about/index.html': page('<section id="team"></section><style>img{-webkit-mask-image:url( https://client.com/wp-content/plugins/elementor/assets/mask-shapes/circle.svg )}</style>') }, { 'dist/vendor/x.css': 'a{background:url(/wp-content/themes/hello/x.png)}' }],
    fragments: [{ 'dist/about/index.html': page('<section id="faq"></section>') }],
    'mega-stretch': [{ 'dist/index.html': page('<div data-id="fe00001"><a href="/about/#team">x</a><a href="https://mavan.agency/">M</a><nav style="--stretch-width:1440px;--stretch-left:-388.29px"></nav></div>') }],
    'gate-inputs': [{ '_tools/inline-scripts.cjs': "const get = (u) => new Promise((res) => https.get(u, (r) => { let d = ''; r.on('data', (c) => (d += c)); r.on('end', () => res(d)); }));" }, { '_qa/SELFTEST.md': '| Plant | Result |\n|---|---|\n| heading-left | **MISSED** |\n| hero | CAUGHT |' }, { '_qa/REPORT.md': '# kit report' }],
    sticky: [{ 'dist/services/index.html': svc({ sticky: '<div data-id="5a1b2c3"></div>' }) }],
    'anim-devices': [{ 'dist/services/index.html': svc({ rv: '<script type="application/json" id="rvmap">{"5a1b2c4":["fadeInRight",1.25,0]}</script>' }) }],
    'tab-titles': [{ 'dist/services/index.html': svc({ tabs: TABS('', '<h3>One</h3>') }) }, { 'dist/services/index.html': svc({ tabs: TABS('<span class="e-n-tab-icon"><svg viewBox="0 0 1 1"></svg></span>', 'One') }) }],
    'page-css': [{ '_source/css/post-1.css': null, '_source/css/post-9.css': '.x{}' }],
    'body-classes': [{ 'dist/services/index.html': svc({ body: 'page-template-default' }) }],
    'defer-data-scripts': [{ 'dist/services/index.html': svc({ defer: '<script type="text/plain" data-defer-js>[{"src":"","code":"{\\"@context\\":\\"https://schema.org\\",\\"@type\\":\\"FAQPage\\"}","attrs":""}]</script>' }) }, { 'dist/services/index.html': svc({ defer: '<script type="text/plain" data-defer-js>{"@context":"https://schema.org","@type":"FAQPage"}</script>' }) }],
    'renamed-classes': [{ 'dist/services/index.html': svc({ extra: '<script>document.querySelector(".elementor-button").setAttribute("aria-expanded", "false");</script>' }) }, { 'dist/services/index.html': svc({ extra: '<script>const g = document.querySelector(".elementor-element-c1107e6 .gallery"); if (!g) return;</script>' }) }, { 'dist/services/index.html': svc({ extra: '<style>.btn .eb .ico svg{transform:rotate(180deg)}</style>' }) }],
    coverage: [{ '_tools/content-coverage.cjs': "console.log('content-coverage: 0 pages compared, 0 with under 80% of live main text')" }, { '_tools/content-coverage.cjs': "console.log('SHORT /blog/x/  ours 900 chars, live 8000 (11%)'); console.log('content-coverage: 3 pages compared, 1 with under 80%'); process.exit(1)" }],
  };
  // pass plants: a correct site that a too-strict check would flag (each must report 0 problems)
  const passes = {
    sticky: [{ 'dist/services/index.html': svc({ sticky: '<div data-id="5a1b2c3"></div><script type="application/json" id="stkmap">{"5a1b2c3":{"sticky":"top"}}</script>' }) }],
    'anim-devices': [{ 'dist/services/index.html': svc({ rv: '' }) }, { '_source/raw/services.html': '<html><head></head><body>' + SVC_RAW.replace('_animation_mobile', '_animation_tablet') + '</body></html>', 'dist/services/index.html': svc({ rv: '<script type="application/json" id="rvmap">{"5a1b2c4":["fadeInRight",1.25,0,"none",""]}</script>' }) }],
    'page-css': [{ '_source/raw/services.html': '<html><head><link rel="stylesheet" href="/wp-content/uploads/elementor/css/post-1.css?ver=4"></head><body class="page-services">' + SVC_RAW + '</body></html>' }],
    'body-classes': [{ 'dist/services/index.html': svc({ body: 'page-services' }) }],
    'defer-data-scripts': [{ 'dist/services/index.html': svc({ defer: '<script type="text/plain" data-defer-js>[{"src":"https://x.example/embed.js","code":"","attrs":""},{"src":"","code":"window.cfg = {\\"a\\": 1}; init();","attrs":""}]</script><script type="application/ld+json">{"@context":"https://schema.org"}</script>' }) }],
    'renamed-classes': [{ 'dist/services/index.html': svc({ extra: '<script type="module">document.querySelectorAll(".ew-archive-posts").forEach((w) => { const b = w.querySelector(".elementor-button-wrapper .elementor-button"); if (!b) return; });</script>' }) },
      { 'dist/services/index.html': svc({ extra: '<a class="elementor-button" href="/x/">X</a><script>document.querySelector(".elementor-button").focus();</script><style>.zicn > svg{display:block}</style>' }) },
      { 'dist/services/index.html': svc({ extra: '<script>var b = document.querySelector(".elementor-button, .eb"); var l = b.querySelector(".elementor-button-text, .ebt"); var g = document.querySelector(\'[data-id="c1107e6"], .elementor-element-c1107e6\');</script>' }) }],
    jquery: [
      // a served bundle that embeds jQuery (no jQuery file name): read by its contents
      { 'dist/js/vendor-bundle.js': '!function(e,t){e.jQuery=e.$=t()}(window,function(){return function(){}});', 'dist/about/index.html': page('<section id="team"></section><script src="/js/vendor-bundle.js"></script><script>jQuery(function($){ $(".chat").css("bottom", 90); });</script>') },
      // Mailchimp's mc-validate.js (embeds jQuery) through a deferred-script loader, served from the vendor host
      { 'dist/about/index.html': page('<section id="team"></section><script type="text/plain" data-defer-js>[{"src":"//s3.amazonaws.com/downloads.mailchimp.com/js/mc-validate.js","code":"","attrs":""},{"src":"","code":"(function($) {window.fnames = new Array();}(jQuery));var $mcj = jQuery.noConflict(true);","attrs":""}]</script>') },
    ],
  };
  // the empty-input rule: each check must refuse (exit 2) when its input is missing, never pass on nothing
  const noRaw = { '_source/raw/home.html': null, '_source/raw/services.html': null }, noPages = { 'dist/index.html': null, 'dist/about/index.html': null, 'dist/services/index.html': null };
  const empty = { 'capture-trackers': { '_source/html/home.html': null }, 'empty-ids': noRaw, jquery: noPages, 'js-links': noRaw, 'image-links': noPages, 'local-assets': noPages, 'wp-assets': noPages, fragments: noPages, 'mega-stretch': noPages,
    sticky: noRaw, 'anim-devices': noRaw, 'tab-titles': noRaw, 'page-css': noRaw, 'body-classes': noRaw, 'defer-data-scripts': noPages, 'renamed-classes': noPages, 'gate-inputs': { '_tools/crawl.cjs': null, '_tools/fetch.cjs': null, '_tools/content-coverage.cjs': null }, coverage: { '_tools/content-coverage.cjs': null } };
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

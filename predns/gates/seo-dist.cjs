#!/usr/bin/env node
/* seo-dist.cjs: crawler-eye checks over the BUILT HTML (what Semrush / Google read, no JavaScript run).
 * Written 2026-12-11 from MyDental's first post-launch Semrush run, which flagged all of these on a site that had
 * passed every pre-DNS gate: labels added by runtime JS don't count, and aria-label is not anchor text to Semrush.
 *
 *   node predns/gates/seo-dist.cjs "<site dir>" --check <name> [--dist dist]     exit 1 = found the problem
 *   node predns/gates/seo-dist.cjs --selftest                                      plants each defect, must catch it
 *
 * Checks (indexable pages only: no meta robots noindex, not 404/500, canonical is the page itself):
 *   anchor-text      a link with an href whose content has no text and no <img alt="...">   (aria-label/title NOT counted)
 *   dup-description  the same meta description on two or more pages
 *   missing-description  no meta description, or an empty one
 *   title-length     <title> longer than 70 characters (Semrush's limit)
 *   h1-equals-title  the H1 text is identical to the <title>
 *   h1-site-suffix   the H1 ends with the site-name tail that the titles carry (" | Brand"): a title tag used as an H1
 *   mavan-credit     no FOLLOW link to mavan.agency holding both MAVAN (img alt / text) and the marketing text (Eli 2026-12-11:
 *                    every build's footer credit links back to the agency; rel nofollow/sponsored/ugc does not count).
 *                    MyDental's was a JS-only container link (data-ha-element-link) that linked nowhere after the move.
 */
const fs = require('fs'), path = require('path'), os = require('os');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const CHECKS = ['anchor-text', 'dup-description', 'missing-description', 'title-length', 'h1-equals-title', 'h1-site-suffix', 'mavan-credit'];

const ent = (s) => s.replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&ndash;|&#8211;/g, '–').replace(/&mdash;|&#8212;/g, '—').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n));
const text = (h) => ent(h.replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const attr = (tag, name) => { const m = tag.match(new RegExp('\\s' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')', 'i')); return m ? ent(m[2] ?? m[3] ?? '') : null; };
const meta = (h, name) => { for (const t of h.match(/<meta\b[^>]*>/gi) || []) if ((attr(t, 'name') || '').toLowerCase() === name) return attr(t, 'content'); return null; };

// a page whose canonical names another URL is a duplicate by declaration (paginated testimonials -> page 1): not checked
const selfCanon = (p) => { const t = (p.html.match(/<link\b[^>]*rel="canonical"[^>]*>/i) || [])[0]; if (!t) return true; try { return new URL(attr(t, 'href')).pathname.replace(/\/?$/, '/') === p.url; } catch { return true; } };
function pages(dist) {
  const out = []; const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name.endsWith('.html')) out.push(p); } };
  walk(dist);
  return out.map((f) => ({ url: '/' + path.relative(dist, f).replace(/\\/g, '/').replace(/index\.html$/, '').replace(/\.html$/, '/'), html: fs.readFileSync(f, 'utf8') }))
    .filter((p) => !/^\/(404|500)\/?$/.test(p.url) && !/noindex/i.test(meta(p.html, 'robots') || '') && selfCanon(p));
}

function run(name, list) {
  const bad = [];
  const title = (h) => { const m = h.match(/<title[^>]*>([\s\S]*?)<\/title>/i); return m ? text(m[1]) : ''; };
  const h1s = (h) => (h.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) || []).map(text);
  if (name === 'anchor-text') {
    for (const p of list) {
      const body = p.html.replace(/^[\s\S]*?<body\b/i, '<body');
      let n = 0, ex = '';
      for (const m of body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
        if (attr('<a' + m[1] + '>', 'href') === null) continue;
        // an aria-label / aria-labelledby / title is a valid accessible name (BTN 12/29: labelled social icons were false positives)
        if (['aria-label', 'aria-labelledby', 'title'].some((k) => (attr('<a' + m[1] + '>', k) || '').trim())) continue;
        const inner = m[2];
        if (text(inner)) continue;
        if ((inner.match(/<img\b[^>]*>/gi) || []).some((t) => (attr(t, 'alt') || '').trim())) continue;
        n++; if (!ex) ex = (attr('<a' + m[1] + '>', 'href') || '').slice(0, 60);
      }
      if (n) bad.push(`${p.url}: ${n} link(s) with no text and no img alt (e.g. ${ex})`);
    }
  } else if (name === 'dup-description') {
    const by = {}; for (const p of list) { const d = (meta(p.html, 'description') || '').trim(); if (d) (by[d] = by[d] || []).push(p.url); }
    for (const [d, us] of Object.entries(by)) if (us.length > 1) bad.push(`${us.length} pages share "${d.slice(0, 60)}...": ${us.slice(0, 4).join(', ')}`);
  } else if (name === 'missing-description') {
    for (const p of list) if (!(meta(p.html, 'description') || '').trim()) bad.push(`${p.url}: no meta description`);
  } else if (name === 'title-length') {
    for (const p of list) { const t = title(p.html); if (t.length > 70) bad.push(`${p.url}: title ${t.length} chars: ${t}`); }
  } else if (name === 'h1-equals-title') {
    for (const p of list) { const t = title(p.html).toLowerCase(); if (t && h1s(p.html).some((h) => h.toLowerCase() === t)) bad.push(`${p.url}: H1 = title "${title(p.html)}"`); }
  } else if (name === 'h1-site-suffix') {
    // the tail most titles share (" | My Dental Touch"): found from the titles themselves, so it works for any site
    const tails = {}; for (const p of list) { const m = title(p.html).match(/\s[|–—-]\s([^|–—-]{3,})$/); if (m) tails[m[1].trim().toLowerCase()] = (tails[m[1].trim().toLowerCase()] || 0) + 1; }
    const [tail, n] = Object.entries(tails).sort((a, b) => b[1] - a[1])[0] || [];
    if (tail && n >= Math.max(2, list.length * 0.3)) {
      const re = new RegExp('\\s[|–—-]\\s*' + tail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
      for (const p of list) for (const h of h1s(p.html)) if (re.test(h)) bad.push(`${p.url}: H1 carries the site-name tail: "${h}"`);
    }
  } else if (name === 'mavan-credit') {
    for (const p of list) {
      const body = p.html.replace(/^[\s\S]*?<body\b/i, '<body');
      let found = false, why = 'no link to mavan.agency';
      for (const m of body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
        const tag = '<a' + m[1] + '>', href = attr(tag, 'href') || '';
        if (!/^(https?:)?\/\/(www\.)?mavan\.agency(\/|$)/i.test(href)) continue;
        if (/\b(nofollow|sponsored|ugc)\b/i.test(attr(tag, 'rel') || '')) { why = 'link to mavan.agency is rel ' + attr(tag, 'rel'); continue; }
        const inner = m[2], alts = (inner.match(/<img\b[^>]*>/gi) || []).map((t) => attr(t, 'alt') || '').join(' ');
        const hasMavan = /mavan/i.test(text(inner) + ' ' + alts), hasMkt = /marketing/i.test(text(inner));
        if (hasMavan && hasMkt) { found = true; break; }
        why = 'link to mavan.agency lacks ' + (hasMavan ? 'the marketing text' : 'MAVAN (img alt or text)');
      }
      if (!found) bad.push(`${p.url}: ${why}`);
    }
  } else throw new Error('unknown --check ' + name + ' (one of ' + CHECKS.join(', ') + ')');
  return bad;
}

if (process.argv.includes('--selftest')) {
  // each defect planted alone into an otherwise clean 3-page site, as it really appeared on MyDental 2026-12-11
  const page = (o = {}) => `<!DOCTYPE html><html><head><title>${o.title ?? 'Page ' + o.k + ' | Acme Dental'}</title>${o.desc === null ? '' : `<meta name="description" content="${o.desc ?? 'About page ' + o.k + ' of the site.'}">`}${o.robots ? `<meta name="robots" content="${o.robots}">` : ''}</head><body><h1>${o.h1 ?? 'Heading ' + o.k}</h1>${o.body ?? '<a href="/x/">Read more<span class="screen-reader-text"> about x</span></a><a href="/y/"><img src="y.jpg" alt="Y"></a><a href="https://mavan.agency/" target="_blank" rel="noopener"><img src="w.png" alt="MAVAN"><p>Dental Marketing</p></a>'}</body></html>`;
  const site = (planted) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-dist-')); ['a', 'b', 'c'].forEach((k, i) => { fs.mkdirSync(path.join(d, k), { recursive: true }); fs.writeFileSync(path.join(d, k, 'index.html'), page({ k, ...(i === 0 ? planted : {}) })); }); return d; };
  const cases = {
    'anchor-text': [{ body: '<a href="https://legitscript.com/x" aria-label="LegitScript certified"><span class="icon"></span></a>' }, { body: '<a href="/x/"><span class="screen-reader-text">LegitScript certified</span><i class="icon"></i></a>' }],
    'dup-description': [{ desc: 'About page b of the site.' }, { desc: 'Before-and-after photos of real patients.' }],
    'missing-description': [{ desc: null }, { desc: 'Has one.' }],
    'title-length': [{ title: 'Full Mouth Dental Implants & Reconstruction in Leesburg, FL | Acme Dental Wellness Studio' }, { title: 'Full Mouth Implants, Leesburg FL | Acme Dental' }],
    'h1-equals-title': [{ title: 'Full Mouth Dental Implants in Leesburg FL', h1: 'Full Mouth Dental Implants in Leesburg FL' }, { title: 'Full Mouth Reconstruction | Acme Dental', h1: 'Full Mouth Dental Implants in Leesburg FL' }],
    'h1-site-suffix': [{ h1: 'Media Hub | Acme Dental' }, { h1: 'Media Hub' }],
    // as found on MyDental: the credit container linked only by addon JS (no <a>); clean = the real follow link
    'mavan-credit': [{ body: '<div data-ha-element-link="{&quot;url&quot;:&quot;https://mavan.agency/&quot;}"><img src="w.png" alt=""><p>Dental Marketing</p></div>' }, { body: '<a href="https://mavan.agency/" target="_blank" rel="noopener"><img src="w.png" alt="MAVAN"><p>Dental Marketing</p></a>' }],
  };
  let ok = true;
  for (const [name, [bad, good]] of Object.entries(cases)) {
    const f = run(name, pages(site(bad))).length, p = run(name, pages(site(good))).length;
    const n = run(name, pages(site({ ...bad, robots: 'noindex, follow' }))).length; // a noindex page is not checked
    const pass = f > 0 && p === 0 && (name === 'dup-description' || n === 0);
    if (name === 'mavan-credit') { const extra = [['nofollow', '<a href="https://mavan.agency/" target="_blank" rel="noopener nofollow"><img src="w.png" alt="MAVAN"><p>Dental Marketing</p></a>'], ['no marketing text', '<a href="https://mavan.agency/" target="_blank" rel="noopener"><img src="w.png" alt="MAVAN"></a>'], ['no MAVAN', '<a href="https://mavan.agency/" target="_blank" rel="noopener"><img src="w.png" alt=""><p>Dental Marketing</p></a>']]; for (const [k, b] of extra) { const e = run(name, pages(site({ body: b }))).length; console.log(`${e > 0 ? 'ok  ' : 'FAIL'} mavan-credit ${k}: planted ${e} found`); ok = ok && e > 0; } }
    console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}: planted ${f} found, clean ${p} found${name === 'dup-description' ? '' : ', noindex ' + n}`); ok = ok && pass;
  }
  process.exit(ok ? 0 : 1);
}

const site = process.argv[2], name = arg('check');
if (!site || !name) { console.error('usage: seo-dist.cjs "<site dir>" --check <' + CHECKS.join('|') + '>   or  --selftest'); process.exit(2); }
const dist = path.resolve(site, arg('dist', 'dist'));
if (!fs.existsSync(dist)) { console.error('no ' + dist + ': build first'); process.exit(2); }
const list = pages(dist); if (!list.length) { console.error(name + ': 0 indexable pages in ' + dist + ': nothing was checked, and an empty input is a failure, not a pass (Dr. Chow C9)'); process.exit(2); }
const bad = run(name, list);
console.log(`${name}: ${list.length} indexable pages, ${bad.length} problem(s)`); bad.slice(0, 15).forEach((b) => console.log('  ' + b));
process.exit(bad.length ? 1 : 0);

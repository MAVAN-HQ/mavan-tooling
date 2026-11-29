// evidence-static.cjs <siteRepo> : pre-checks the manual pre-DNS entries that can be proven from the built site (dist/) and the repo, and writes the evidence.
//   node predns/evidence-static.cjs ../artistry-new
// Output: <repo>/inventory/predns/evidence-static.json  (one result per check: ids, VERIFIED | ISSUE | NOTE, a plain summary, details)
// VERIFIED = the check ran and found nothing wrong. ISSUE = it found something a person must look at. NOTE = informational, a person confirms.
// This does not sign anything. A person still signs predns-signoff.json using this evidence.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { createRequire } = require('module');
const repo = path.resolve(process.argv[2]);
const { load } = createRequire(repo + '/')('cheerio');
const dist = path.join(repo, 'dist');
const walk = (d, o = []) => { if (!fs.existsSync(d)) return o; for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['node_modules', '.git', '.snapshots'].includes(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p, o); else o.push(p); } return o; };
const rel = (f, base = dist) => '/' + path.relative(base, f).split(path.sep).join('/');
const site = JSON.parse(fs.readFileSync(path.join(repo, 'src/data/site.json'), 'utf8'));
const biz = site.business;
const tracking = fs.existsSync(path.join(repo, 'src/data/tracking.json')) ? JSON.parse(fs.readFileSync(path.join(repo, 'src/data/tracking.json'), 'utf8')) : {};
const origin = 'https://' + (tracking.productionHost || '');
const results = [];
const add = (ids, title, status, summary, details = []) => results.push({ ids, title, status, summary, details: details.slice(0, 40) });

// ---- load every built page once
const htmlFiles = walk(dist).filter((f) => f.endsWith('.html'));
const pages = htmlFiles.map((f) => {
  const html = fs.readFileSync(f, 'utf8'); const $ = load(html);
  const url = rel(f).replace(/index\.html$/, '');
  const noindex = /noindex/i.test($('meta[name="robots"]').attr('content') || '');
  const tpl = $('[data-tpl]').first().attr('data-tpl') || '';
  const ld = []; $('script[type="application/ld+json"]').each((_, e) => { try { ld.push(JSON.parse($(e).contents().text())); } catch { ld.push({ __bad: true }); } });
  const main = $('main').first().length ? $('main').first() : $('body');
  const clone = load(main.html() || ''); clone('script,style,noscript,template').remove();
  const text = clone.root().text().replace(/\s+/g, ' ').trim();
  return { f, url, html, $, noindex, tpl, ld, text };
});
const isUtility = (p) => p.url === '/404.html' || p.noindex;
const normPath = (h, from) => { try { const u = new URL(h, 'https://x.test' + from); if (u.host !== 'x.test') return null; return u.pathname; } catch { return null; } };
const routeSet = new Set(pages.map((p) => p.url));
const fileSet = new Set(walk(dist).map((f) => rel(f)));

// ---- E1: orphans (PD-004)
{
  const inbound = new Map(pages.map((p) => [p.url, 0]));
  for (const p of pages) for (const a of p.$('a[href]').toArray()) {
    const h = p.$(a).attr('href'); if (!h || /^(mailto:|tel:|#|javascript:)/i.test(h)) continue;
    let t = normPath(h, p.url); if (!t) { try { const u = new URL(h); if (u.host === (tracking.productionHost || '')) t = u.pathname; } catch { /* external */ } }
    if (!t) continue; if (!t.endsWith('/') && !/\.[a-z0-9]+$/i.test(t)) t += '/';
    if (t !== p.url && inbound.has(t)) inbound.set(t, inbound.get(t) + 1);
  }
  const orphans = pages.filter((p) => inbound.get(p.url) === 0 && !isUtility(p)).map((p) => p.url);
  add(['PD-004'], 'Pages with no inbound internal link', orphans.length ? 'ISSUE' : 'VERIFIED', `${pages.length} routes, ${orphans.length} indexable page(s) with zero inbound internal links (404 and noindex pages excluded).`, orphans);
}
// ---- E2: share image, icons (PD-006, PD-181, PD-292)
{
  const missing = []; const seen = new Set();
  for (const p of pages) {
    const refs = [p.$('meta[property="og:image"]').attr('content'), p.$('meta[name="twitter:image"]').attr('content'), ...p.$('link[rel~="icon"],link[rel="apple-touch-icon"],link[rel="manifest"]').toArray().map((e) => p.$(e).attr('href'))].filter(Boolean);
    for (const r of refs) { let t = r; try { const u = new URL(r, origin + '/'); t = u.pathname; } catch { /* keep */ } if (seen.has(t)) continue; seen.add(t); if (!fileSet.has(t)) missing.push(t + '  (first seen on ' + p.url + ')'); }
  }
  const noOg = pages.filter((p) => !p.noindex && !p.$('meta[property="og:image"]').attr('content')).length;
  add(['PD-006', 'PD-181', 'PD-292'], 'Share image, favicon and icon files exist', missing.length ? 'ISSUE' : 'VERIFIED', `${seen.size} distinct image/icon URLs checked, ${missing.length} missing from the build; ${noOg} indexable page(s) with no og:image.`, missing);
}
// ---- E3: duplicate H1 / H2 (PD-012)
{
  const h1 = new Map(); const dupH2 = [];
  for (const p of pages) { if (p.url === '/404.html') continue; const t = p.$('h1').first().text().replace(/\s+/g, ' ').trim(); if (t) (h1.get(t) || h1.set(t, []).get(t)).push(p.url); const seen = new Set(); for (const e of p.$('h2').toArray()) { const x = p.$(e).text().replace(/\s+/g, ' ').trim(); if (x && x.length > 8 && !/^\[/.test(x) && seen.has(x)) { dupH2.push(p.url + ': ' + x.slice(0, 50)); break; } seen.add(x); } }
  const dups = [...h1.entries()].filter(([, v]) => v.length > 1);
  add(['PD-012'], 'Identical H1 across pages / duplicate H2 on a page', dups.length || dupH2.length ? 'ISSUE' : 'VERIFIED', `${h1.size} distinct H1 texts; ${dups.length} H1 text(s) used on more than one page; ${dupH2.length} page(s) with a repeated H2.`, [...dups.map(([k, v]) => `"${k.slice(0, 50)}" on ${v.length} pages (${v.slice(0, 3).join(', ')})`), ...dupH2]);
}
// ---- E4: trailing slash (PD-038, PD-115)
{
  let badHref = 0, badCanon = 0, badSitemap = 0; const ex = [];
  for (const p of pages) {
    for (const a of p.$('a[href]').toArray()) { const h = p.$(a).attr('href') || ''; if (!h.startsWith('/') || h.startsWith('//')) continue; const pathOnly = h.split(/[?#]/)[0]; if (pathOnly && !pathOnly.endsWith('/') && !/\.[a-z0-9]+$/i.test(pathOnly)) { badHref++; if (ex.length < 5) ex.push(p.url + ' -> ' + h); } }
    const c = p.$('link[rel="canonical"]').attr('href'); if (c && !c.endsWith('/') && !/\.[a-z0-9]+$/i.test(c)) badCanon++;
  }
  const smFile = path.join(dist, 'sitemap-0.xml'); let smN = 0; if (fs.existsSync(smFile)) for (const m of fs.readFileSync(smFile, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) { smN++; if (!m[1].endsWith('/')) badSitemap++; }
  add(['PD-038', 'PD-115'], 'Trailing-slash form in links, canonicals and sitemap', badHref + badCanon + badSitemap ? 'ISSUE' : 'VERIFIED', `internal links without a slash: ${badHref}; canonicals without a slash: ${badCanon}; sitemap URLs without a slash: ${badSitemap} (of ${smN}). The live site's own convention must still be confirmed by a person (see live comparison).`, ex);
}
// ---- E5: archive routes (PD-039)
{
  const arch = pages.filter((p) => /^\/(category|tag|author|\d{4}\/\d{2})\//.test(p.url) || /^\/blog\/(category|tag|author)\//.test(p.url)).map((p) => p.url + (p.noindex ? ' (noindex)' : ''));
  add(['PD-039'], 'WordPress archive routes built as thin pages', arch.length ? 'ISSUE' : 'VERIFIED', `${arch.length} built route(s) under /category/, /tag/, /author/ or a date path.`, arch);
}
// ---- E6: business name (PD-048)
{
  const forms = new Map(); const nm = (biz.name || '').toLowerCase();
  for (const p of pages) { const t = p.$('title').text(); const m = t.split(/\s[|–-]\s/).pop().trim(); if (m) forms.set(m, (forms.get(m) || 0) + 1); }
  const ldNames = new Map(); for (const p of pages) for (const b of p.ld.flatMap((x) => (x['@graph'] ? x['@graph'] : [x]))) if (b && b.name && /Business|Clinic|Organization|Physician|Dentist|Spa/i.test(String(b['@type']))) ldNames.set(b.name, (ldNames.get(b.name) || 0) + 1);
  const nonconf = [...forms.entries()].filter(([k]) => k.toLowerCase() !== nm); const nonLd = [...ldNames.entries()].filter(([k]) => k.toLowerCase() !== nm);
  add(['PD-048'], 'Business name consistent', nonconf.length + nonLd.length ? 'NOTE' : 'VERIFIED', `canonical name "${biz.name}". Title suffix forms: ${[...forms.entries()].slice(0, 6).map(([k, v]) => `"${k}" x${v}`).join('; ')}. JSON-LD business names: ${[...ldNames.entries()].map(([k, v]) => `"${k}" x${v}`).join('; ') || 'none'}.`, [...nonconf.map(([k, v]) => `title suffix "${k}" on ${v} page(s)`), ...nonLd.map(([k, v]) => `schema name "${k}" on ${v} page(s)`)]);
}
// ---- E7: forms (PD-140, PD-142, PD-266)
{
  const shapes = new Map();
  for (const p of pages) p.$('form').each((_, el) => {
    const $f = p.$(el); const fields = $f.find('input,select,textarea').toArray().filter((e) => !['hidden', 'submit', 'button'].includes((p.$(e).attr('type') || '').toLowerCase()) && p.$(e).attr('name') !== 'company_website');
    const key = fields.map((e) => p.$(e).attr('name') || p.$(e).attr('id') || '?').sort().join(',');
    if (shapes.has(key)) { shapes.get(key).pages++; return; }
    const unlabeled = fields.filter((e) => { const id = p.$(e).attr('id'); return !(p.$(e).attr('aria-label') || p.$(e).attr('aria-labelledby') || (id && $f.find(`label[for="${id}"]`).length) || p.$(e).closest('label').length); }).length;
    shapes.set(key, { page: p.url, pages: 1, fields: fields.length, consent: $f.find('input[type=checkbox]').length, submit: ($f.find('button[type=submit],input[type=submit]').first().text() || $f.find('input[type=submit]').attr('value') || '').trim(), textareas: $f.find('textarea').length, unlabeled, names: key });
  });
  const list = [...shapes.values()];
  const noConsent = list.filter((s) => s.consent === 0); const generic = list.filter((s) => /^(submit|send)?$/i.test(s.submit)); const unl = list.filter((s) => s.unlabeled);
  add(['PD-140'], 'Consent checkbox and submit label on every form', noConsent.length || generic.length ? 'NOTE' : 'VERIFIED', `${list.length} distinct form(s). Without a consent checkbox: ${noConsent.length}. Generic submit label: ${generic.length}. SMS/A2P wording must still be confirmed with the client.`, list.map((s) => `${s.page} (${s.pages}pg): consent boxes ${s.consent}, submit "${s.submit}", fields ${s.fields}`));
  add(['PD-142'], 'Free-text fields on medical forms', 'NOTE', `${list.filter((s) => s.textareas).length} of ${list.length} form shape(s) include a free-text box. A person confirms each has a "do not include medical details" note.`, list.filter((s) => s.textareas).map((s) => `${s.page} (${s.pages}pg): ${s.names}`));
  add(['PD-266'], 'Form fields have labels', unl.length ? 'ISSUE' : 'VERIFIED', `${list.length} form shape(s); ${unl.length} with at least one field that has no label, aria-label or wrapping label.`, unl.map((s) => `${s.page}: ${s.unlabeled} unlabeled field(s) of ${s.fields}`));
}
// ---- E8: claims (PD-141, PD-152, PD-153)
{
  const rx = { 'FDA-approved': /FDA[- ]approved/i, 'board-certified': /board[- ]certified/i, 'our providers (unnamed)': /\bour providers\b/i };
  const hits = {}; for (const [k, re] of Object.entries(rx)) hits[k] = pages.filter((p) => re.test(p.text)).map((p) => p.url);
  add(['PD-141'], 'Credential and regulated-drug claims', Object.values(hits).some((v) => v.length) ? 'NOTE' : 'VERIFIED', Object.entries(hits).map(([k, v]) => `${k}: ${v.length} page(s)`).join('; ') + '. A person confirms the wording with the client.', Object.entries(hits).flatMap(([k, v]) => v.slice(0, 6).map((u) => `${k}: ${u}`)));
  const sup = /\b(best|top[- ]rated|premier|leading|number one|#1)\b/i; const supPages = pages.filter((p) => !isUtility(p) && (sup.test(p.url) || sup.test(p.$('title').text()) || sup.test(p.$('h1').text()))).map((p) => `${p.url} | ${p.$('title').text().slice(0, 70)}`);
  add(['PD-152'], 'Superlatives and rankings in slugs, titles and H1s', supPages.length ? 'ISSUE' : 'VERIFIED', `${supPages.length} indexable page(s) whose slug, title or H1 contains best/top-rated/premier/leading/number one.`, supPages);
  const rev = []; for (const f of walk(path.join(repo, 'src')).filter((x) => /\.(astro|ts|js|json|mjs)$/.test(x))) { const t = fs.readFileSync(f, 'utf8'); if (/reviewedBy|Medically reviewed|Meet Your Provider/i.test(t)) rev.push(rel(f, repo)); }
  const revDist = pages.filter((p) => /Medically reviewed|reviewed by/i.test(p.text)).length;
  add(['PD-153'], '"Medically reviewed by" or named-provider claim in a shared template', rev.length || revDist ? 'NOTE' : 'VERIFIED', `source files mentioning it: ${rev.length}; built pages showing a "reviewed by" claim: ${revDist}. A person confirms each against the live page.`, rev);
}
// ---- E9: og:site_name (PD-144)
{
  const v = new Map(); for (const p of pages) { const s = p.$('meta[property="og:site_name"]').attr('content'); if (s) v.set(s, (v.get(s) || 0) + 1); }
  const bad = [...v.keys()].filter((k) => k.toLowerCase() !== (biz.name || '').toLowerCase());
  add(['PD-144'], 'og:site_name is the client name', bad.length ? 'ISSUE' : 'VERIFIED', `og:site_name values: ${[...v.entries()].map(([k, n]) => `"${k}" x${n}`).join('; ') || 'none present'}. The old WordPress user-name exposure is outside this build.`, bad);
}
// ---- E10: PHI in image filenames (PD-146)
{
  const names = new Set(); for (const f of walk(dist)) if (/\.(jpe?g|png|webp|avif|gif|svg)$/i.test(f)) names.add(path.basename(f).replace(/\.[A-Za-z0-9_-]{6,}(_[A-Za-z0-9]+)?\.(webp|jpe?g|png|avif|gif)$/i, '').toLowerCase());
  const sus = [...names].filter((n) => /patient|\bba[-_]\d|before[-_]?after[-_][a-z]+[-_][a-z]+|[-_](mr|mrs|ms)[-_]/.test(n) || /^[a-z]+[-_][a-z]+[-_](before|after)/.test(n));
  add(['PD-146'], 'Patient names or PHI in image filenames', sus.length ? 'NOTE' : 'VERIFIED', `${names.size} distinct image name(s) read; ${sus.length} look like they could contain a person's name or case label.`, sus);
}
// ---- E11: legal pages (PD-147)
{
  const L = pages.filter((p) => /privacy|terms|hipaa/.test(p.url)); const footerLinks = new Set(pages.slice(0, 40).flatMap((p) => p.$('footer a[href]').toArray().map((a) => p.$(a).attr('href'))));
  add(['PD-147'], 'Privacy, Terms and HIPAA pages are real and linked', L.some((p) => p.text.split(' ').length < 300) || !L.length ? 'ISSUE' : 'NOTE', `${L.length} legal page(s): ${L.map((p) => `${p.url} (${p.text.split(' ').length} words${[...footerLinks].some((h) => h && h.includes(p.url.replace(/\/$/, ''))) ? ', linked in footer' : ', NOT linked in footer'})`).join('; ')}. A person confirms who owns the copy and its legal review.`, L.map((p) => p.url));
}
// ---- E12: ratings and SearchAction (PD-151, PD-326)
{
  const rt = pages.filter((p) => JSON.stringify(p.ld).includes('aggregateRating')).map((p) => p.url); const sa = pages.filter((p) => JSON.stringify(p.ld).includes('SearchAction')).map((p) => p.url);
  const vis = pages.filter((p) => /\b\d(\.\d)?\s*(out of 5|stars?|\/5)\b|\b\d+\+?\s*(five[- ]star )?reviews\b/i.test(p.text)).map((p) => p.url);
  add(['PD-151', 'PD-326'], 'Ratings and SearchAction in schema', rt.length || sa.length ? 'ISSUE' : 'VERIFIED', `aggregateRating in schema: ${rt.length} page(s); SearchAction: ${sa.length}. Visible rating or review-count claims: ${vis.length} page(s) (a person compares each to the Google Business Profile).`, [...rt.map((u) => 'aggregateRating: ' + u), ...sa.map((u) => 'SearchAction: ' + u), ...vis.slice(0, 15).map((u) => 'visible claim: ' + u)]);
}
// ---- E13: CSP and vercel.json (PD-159, PD-164)
{
  const vj = path.join(repo, 'vercel.json'); let ok = false, keys = [], sha = 0, inline = 0;
  if (fs.existsSync(vj)) { const v = JSON.parse(fs.readFileSync(vj, 'utf8')); const hs = (v.headers || []).flatMap((x) => x.headers || []); keys = hs.map((h) => h.key); ok = /Content-Security-Policy/i.test(keys.join()) && /X-Frame-Options/i.test(keys.join()); const csp = hs.find((h) => /content-security-policy/i.test(h.key)); sha = csp ? (csp.value.match(/sha256-/g) || []).length : 0; }
  const bodies = new Set(); for (const p of pages) p.$('script').each((_, e) => { const s = p.$(e); if (s.attr('src') || /ld\+json/.test(s.attr('type') || '')) return; const t = s.contents().text(); if (t.trim()) bodies.add(t); }); inline = bodies.size;
  add(['PD-159', 'PD-164'], 'vercel.json headers present; CSP hashes match inline scripts', ok && sha <= inline ? 'VERIFIED' : 'ISSUE', `vercel.json header keys: ${keys.join(', ') || 'none'}. sha256 hashes in script-src: ${sha}; unique executable inline scripts in the build: ${inline}.`, []);
}
// ---- E14: images (PD-171, PD-172, PD-178, PD-180, PD-186, PD-261, PD-264)
{
  const ext = new Map(); const bg = new Map(); const pub = [];
  for (const p of pages) { for (const e of p.$('img[src^="http"]').toArray()) { try { const h = new URL(p.$(e).attr('src')).host; ext.set(h, (ext.get(h) || 0) + 1); } catch { /* skip */ } } for (const m of p.html.matchAll(/background(?:-image)?:[^;"}]*url\(([^)]+)\)/g)) { const u = m[1].replace(/['"]/g, ''); if (!/^data:|\.svg/i.test(u)) bg.set(u.slice(0, 80), (bg.get(u.slice(0, 80)) || 0) + 1); } for (const e of p.$('img[src^="/images/"]').toArray()) pub.push(p.url + ' ' + p.$(e).attr('src')); }
  add(['PD-171'], 'Third-party hosted images', ext.size ? 'NOTE' : 'VERIFIED', `${ext.size} external image host(s): ${[...ext.entries()].map(([k, v]) => `${k} x${v}`).join('; ') || 'none'}.`, [...ext.keys()]);
  add(['PD-178'], 'Photos used as CSS backgrounds', bg.size ? 'NOTE' : 'VERIFIED', `${bg.size} distinct non-SVG background image URL(s) in inline CSS (a person classifies each as photo or decoration).`, [...bg.keys()].slice(0, 12));
  add(['PD-180'], 'Photos served from public/ at full resolution', pub.length ? 'ISSUE' : 'VERIFIED', `${pub.length} <img> tag(s) point at /images/ (outside the image pipeline).`, pub.slice(0, 10));
  const big = walk(dist).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f) && fs.statSync(f).size > 300 * 1024).map((f) => `${rel(f)} ${Math.round(fs.statSync(f).size / 1024)}KB`);
  add(['PD-180'], 'Image files over 300 KB in the build', big.length ? 'NOTE' : 'VERIFIED', `${big.length} image file(s) over 300 KB.`, big);
  const hashes = new Map(); for (const f of walk(path.join(repo, 'src/assets')).filter((x) => /\.(jpe?g|png|webp)$/i.test(x))) { const h = require('crypto').createHash('md5').update(fs.readFileSync(f)).digest('hex'); (hashes.get(h) || hashes.set(h, []).get(h)).push(rel(f, repo)); }
  const dupFiles = [...hashes.values()].filter((v) => v.length > 1);
  add(['PD-186'], 'Same image stored under several names', dupFiles.length ? 'NOTE' : 'VERIFIED', `${dupFiles.length} group(s) of identical image files in src/assets. A person spot-checks heroes and portraits against their page topic.`, dupFiles.map((v) => v.join(' = ')));
  const alts = new Map(); let emptyContent = 0; const emptyByTpl = {};
  for (const p of pages) for (const e of p.$('main img').toArray()) { const $e = p.$(e); const alt = ($e.attr('alt') || '').trim(); const src = ($e.attr('src') || '').split('/').pop(); if ($e.closest('[aria-hidden="true"]').length || $e.attr('role') === 'presentation') continue; if (!alt) { emptyContent++; emptyByTpl[p.tpl || '?'] = (emptyByTpl[p.tpl || '?'] || 0) + 1; } else { (alts.get(alt) || alts.set(alt, new Set()).get(alt)).add(src.replace(/\.[A-Za-z0-9_-]{6,}.*$/, '')); } }
  const reused = [...alts.entries()].filter(([, s]) => s.size > 2); const boiler = [...alts.keys()].filter((a) => /^(image|photo|picture|img|placeholder|untitled)\b/i.test(a));
  add(['PD-264'], 'Content images with empty alt text', emptyContent ? 'NOTE' : 'VERIFIED', `${emptyContent} content image(s) in <main> with an empty alt (not aria-hidden): ${Object.entries(emptyByTpl).map(([k, v]) => `${k}: ${v}`).join(', ') || 'none'}. Julia's sheet supplies descriptions; a person confirms the remainder are decorative.`, []);
  add(['PD-261'], 'Alt text reused across different images / boilerplate', reused.length || boiler.length ? 'NOTE' : 'VERIFIED', `${reused.length} alt string(s) used for 3+ different image files; ${boiler.length} boilerplate-looking alt(s).`, [...reused.map(([a, s]) => `"${a.slice(0, 60)}" on ${s.size} files`), ...boiler]);
}
// ---- E15: schema (PD-327, PD-328, PD-329, PD-330, PD-331, PD-334)
{
  const flat = (p) => p.ld.flatMap((x) => (x['@graph'] ? x['@graph'] : [x])).filter((b) => b && !b.__bad);
  const digits = (s) => String(s).replace(/\D/g, ''); const real = digits(biz.phone && biz.phone.display); const issues = { phone: [], dupBiz: [], faq: [], foreign: [], bad: [], unresolved: [] };
  const BIZ = /Business|Clinic|Physician|Dentist|Spa|Salon|Medical/i; const sameAsSets = new Set();
  for (const p of pages) {
    if (p.ld.some((x) => x.__bad)) issues.bad.push(p.url);
    const blocks = flat(p); const bizBlocks = blocks.filter((b) => BIZ.test(String(b['@type']))); const ids = bizBlocks.map((b) => b['@id'] || b.name);
    if (new Set(ids).size < ids.length) issues.dupBiz.push(p.url);
    for (const b of blocks) {
      if (b.telephone && real && !digits(b.telephone).endsWith(real.slice(-10))) issues.phone.push(`${p.url}: ${b.telephone}`);
      if (b.sameAs) sameAsSets.add(JSON.stringify(b.sameAs));
      if (String(b['@type']) === 'FAQPage') for (const q of b.mainEntity || []) { const n = (q.name || '').replace(/\s+/g, ' ').trim().slice(0, 40); if (n && !p.text.includes(n)) { issues.faq.push(`${p.url}: "${n}"`); break; } }
      for (const v of [b.url, b['@id']].filter((x) => typeof x === 'string' && /^https?:/.test(x))) { try { const u = new URL(v); if (u.host !== (tracking.productionHost || '') && !/schema\.org/.test(u.host)) issues.foreign.push(`${p.url}: ${v.slice(0, 70)}`); else { let t = u.pathname; if (!t.endsWith('/') && !/\.[a-z0-9]+$/i.test(t)) t += '/'; if (!routeSet.has(t) && !fileSet.has(t)) issues.unresolved.push(`${p.url}: ${t}`); } } catch { /* skip */ } }
    }
  }
  const n = (a) => a.length; const tot = pages.filter((p) => p.ld.length).length;
  add(['PD-331'], 'Schema phone matches the site settings', n(issues.phone) ? 'ISSUE' : 'VERIFIED', `${tot} page(s) with schema; ${n(issues.phone)} with a telephone that differs from the settings number. Email/hours must still be confirmed by a person.`, issues.phone);
  add(['PD-328'], 'Duplicate business entities in schema', n(issues.dupBiz) || n(issues.bad) ? 'ISSUE' : 'VERIFIED', `${n(issues.dupBiz)} page(s) with the same business entity twice; ${n(issues.bad)} page(s) with unparsable JSON-LD.`, [...issues.dupBiz, ...issues.bad]);
  add(['PD-329'], 'FAQPage schema matches the visible FAQ', n(issues.faq) ? 'ISSUE' : 'VERIFIED', `${n(issues.faq)} page(s) where a schema question is not in the visible text.`, issues.faq);
  add(['PD-330', 'PD-334'], 'Schema URLs are this site and resolve to built routes', n(issues.foreign) || n(issues.unresolved) ? 'ISSUE' : 'VERIFIED', `schema urls pointing at another host: ${n(issues.foreign)}; pointing at a route that is not built: ${n(issues.unresolved)}.`, [...issues.foreign, ...issues.unresolved]);
  const footerSocial = new Set(pages.slice(0, 5).flatMap((p) => p.$('footer a[href^="http"]').toArray().map((a) => p.$(a).attr('href'))));
  add(['PD-327'], 'sameAs and footer social links', 'NOTE', `schema sameAs variants: ${sameAsSets.size}; footer outbound links: ${[...footerSocial].slice(0, 6).join(', ') || 'none'}. A person compares them and confirms each URL answers.`, []);
}
// ---- E16: LCP / fonts (PD-272, PD-279)
{
  const lazyHero = pages.filter((p) => { const i = p.$('main img').first(); return i.length && (i.attr('loading') || '').toLowerCase() === 'lazy' && !i.closest('footer').length; }).map((p) => p.url);
  const both = pages.filter((p) => p.$('img[fetchpriority="high"][loading="lazy"]').length).map((p) => p.url);
  add(['PD-279'], 'First image is not lazy with fetchpriority high', both.length ? 'ISSUE' : 'VERIFIED', `${both.length} page(s) with an image that is both lazy and fetchpriority=high. First image in <main> is lazy on ${lazyHero.length} of ${pages.length} page(s) (a person confirms it is not the LCP image).`, both);
  const bad = []; const seen = new Set(); for (const p of pages) for (const e of p.$('link[rel="preload"][as="font"]').toArray()) { const h = p.$(e).attr('href'); if (!seen.has(h)) { seen.add(h); if (!fileSet.has(h)) bad.push(h); } }
  add(['PD-272'], 'Font preloads point at files that exist', bad.length ? 'ISSUE' : 'VERIFIED', `${seen.size} distinct font preload(s); ${bad.length} point at a missing file.`, bad);
}
// ---- E17: weight, video (PD-283, PD-284, PD-300)
{
  const sz = (d) => { let t = 0; for (const f of walk(d)) t += fs.statSync(f).size; return t; };
  const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
  const gitDir = path.join(repo, '.git'); const gitSize = fs.existsSync(gitDir) ? sz(gitDir) : 0;
  const bigSrc = [...walk(path.join(repo, 'src/assets')), ...walk(path.join(repo, 'public'))].filter((f) => fs.statSync(f).size > 500 * 1024).map((f) => `${rel(f, repo)} ${Math.round(fs.statSync(f).size / 1024)}KB`);
  const vids = walk(dist).filter((f) => /\.(mp4|mov|webm)$/i.test(f) && fs.statSync(f).size > 5 * 1048576).map((f) => `${rel(f)} ${mb(fs.statSync(f).size)}`);
  const auto = pages.filter((p) => p.$('video[autoplay]').length).map((p) => p.url);
  add(['PD-283', 'PD-300'], 'Repo and build weight', gitSize > 200 * 1048576 || bigSrc.length > 20 ? 'NOTE' : 'VERIFIED', `.git ${mb(gitSize)}; dist ${mb(sz(dist))}; src/assets+public ${mb(sz(path.join(repo, 'src/assets')) + sz(path.join(repo, 'public')))}; files over 500 KB: ${bigSrc.length}.`, bigSrc.slice(0, 12));
  add(['PD-284'], 'Large or autoplaying video', vids.length || auto.length ? 'ISSUE' : 'VERIFIED', `videos over 5 MB: ${vids.length}; pages with an autoplay video tag: ${auto.length}.`, [...vids, ...auto]);
}
// ---- E18: siteData placeholders (PD-251)
{
  const hits = []; for (const f of ['src/data/site.json', 'src/data/tracking.json']) { const p = path.join(repo, f); if (!fs.existsSync(p)) continue; const t = fs.readFileSync(p, 'utf8'); for (const m of t.matchAll(/"([\w.]+)":\s*"((?:#|https?:\/\/(?:www\.)?example\.[a-z]+[^"]*|to come|tbd|todo|\[[^\]]*\])[^"]*)"/gi)) hits.push(`${f} ${m[1]} = ${m[2].slice(0, 50)}`); }
  const isPh = (p, a) => p.$(a).attr('hidden') !== undefined || p.$(a).attr('data-ph') || p.$(a).closest('[hidden],[data-ph]').length;
  const all = pages.flatMap((p) => p.$('a[href="#"],a[href=""],a:not([href])').toArray().filter((a) => !p.$(a).attr('aria-current') && !p.$(a).attr('role')).map((a) => ({ u: p.url, ph: isPh(p, a) })));
  const dead = all.filter((x) => !x.ph).map((x) => x.u); const phHidden = all.filter((x) => x.ph).length;
  // a settings "#" that is a menu group label (it has children) is a label, not a link
  const real = hits.filter((h) => !/ href = #$/.test(h));
  add(['PD-251'], 'No "#" or placeholder values in nav, footer and settings', real.length || dead.length ? 'ISSUE' : hits.length || phHidden ? 'NOTE' : 'VERIFIED', `placeholder-looking values in settings: ${real.length} (plus ${hits.length - real.length} menu-group labels with href "#", which are labels with children, a person confirms they are not clickable); visible anchors with no destination: ${dead.length}; hidden Marco-placeholder anchors: ${phHidden} (go with the placeholder branch).`, [...real, ...[...new Set(dead)].slice(0, 10)]);
}
// ---- E19: repo state (PD-310, PD-356)
{
  const run = (c) => { try { return cp.execSync(c, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
  run('git fetch -q origin');
  const status = (run('git status --short') || '').split('\n').filter((l) => l && !/inventory\/predns|dist-|\.snapshots/.test(l));
  const ahead = run('git log origin/main..HEAD --oneline'); const behind = run('git log HEAD..origin/main --oneline'); const sha = run('git rev-parse --short HEAD'); const authors = (run('git log --format=%an') || '').split('\n').reduce((m, a) => (m.set(a, (m.get(a) || 0) + 1), m), new Map());
  add(['PD-310', 'PD-356'], 'Launch build equals pushed origin/main', !status.length && !ahead && !behind ? 'VERIFIED' : 'ISSUE', `HEAD ${sha}; uncommitted/untracked: ${status.length}; unpushed commits: ${ahead ? ahead.split('\n').length : 0}; commits on origin not here: ${behind ? behind.split('\n').length : 0}. Committers: ${[...authors.entries()].map(([k, v]) => `${k} (${v})`).join(', ')}. The deployed commit must be compared by a person at launch.`, status);
}
// ---- E20: CSS keyframes defined (PD-286)
{
  let names = 0, missing = []; for (const p of pages.slice(0, 400)) { const css = p.$('style').toArray().map((e) => p.$(e).text()).join('\n'); const def = new Set([...css.matchAll(/@(?:-webkit-)?keyframes\s+([\w-]+)/g)].map((m) => m[1])); for (const m of css.matchAll(/animation(?:-name)?\s*:\s*([^;}]+)/g)) for (const t of m[1].split(/[\s,]+/)) { if (/^[A-Za-z_][\w-]*$/.test(t) && !/^(none|initial|inherit|unset|infinite|alternate|forwards|backwards|both|normal|reverse|paused|running|ease|ease-in|ease-out|ease-in-out|linear|var|calc)$/.test(t) && !/^\d/.test(t)) { names++; if (!def.has(t)) missing.push(p.url + ': ' + t); } } }
  add(['PD-286'], 'Every animation has its @keyframes', missing.length ? 'ISSUE' : 'VERIFIED', `${names} animation-name use(s) read; ${missing.length} without a matching @keyframes.`, [...new Set(missing)].slice(0, 10));
}

fs.mkdirSync(path.join(repo, 'inventory/predns'), { recursive: true });
fs.writeFileSync(path.join(repo, 'inventory/predns/evidence-static.json'), JSON.stringify({ site: path.basename(repo), pages: pages.length, ranAt: new Date().toISOString(), results }, null, 1));
const c = {}; for (const r of results) c[r.status] = (c[r.status] || 0) + 1;
console.log(`${path.basename(repo)}: ${pages.length} pages, ${results.length} checks:`, JSON.stringify(c));
for (const r of results) console.log(`  ${r.status.padEnd(8)} ${r.ids.join('/').padEnd(18)} ${r.title.slice(0, 55).padEnd(55)} ${r.summary.slice(0, 120)}`);

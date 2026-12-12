#!/usr/bin/env node
/* icon-link.cjs (MyWellness 2026-12-11, Christel: "RESULTS + phone, yah this is wrong"): an icon must fit what its link
 * does. Live's mobile bar put a phone icon on the before/after gallery link; a faithful copy shipped it.
 *   phone icon -> tel: only;  envelope -> mailto:/contact/form anchor;  calendar or map marker -> never tel:/mailto:
 * Reads Elementor/Font Awesome icon classes (e-fas-*, fa-*) inside each <a>.
 *   node icon-link.cjs <dist>          exit 1 on any mismatch
 */
const fs = require('fs'), path = require('path'); const { pages } = require('./serve-dist.cjs');
const dist = path.resolve(process.argv[2] || 'dist');
const ic = (name) => new RegExp(`\\b(e-fa[srb]-|fa-)(${name})\\b`);
const RULES = [
  { icon: ic('phone|phone-alt|phone-square|phone-square-alt|mobile|mobile-alt'), ok: (h) => /^tel:/i.test(h), say: 'phone icon on a link that is not tel:' },
  { icon: ic('envelope|envelope-open'), ok: (h) => /^mailto:|contact|#/i.test(h), say: 'envelope icon on a link that is not email/contact' },
  { icon: ic('calendar|calendar-alt|calendar-check'), ok: (h) => !/^(tel|mailto):/i.test(h), say: 'calendar icon on a phone/email link' },
  { icon: ic('map-marker|map-marker-alt|map-pin'), ok: (h) => !/^(tel|mailto):/i.test(h), say: 'map icon on a phone/email link' },
];
const seen = new Map(); let n = 0;
for (const u of pages(dist)) {
  const h = fs.readFileSync(path.join(dist, u, 'index.html'), 'utf8'); n++;
  for (const m of h.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]{0,1500}?)<\/a>/g)) {
    const [, href, inner] = m; if (!/<svg|<i\b/.test(inner)) continue;
    const text = inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
    for (const r of RULES) if (r.icon.test(inner) && !r.ok(href)) { const k = `${r.say}: "${text}" -> ${href}`; seen.set(k, (seen.get(k) || 0) + 1); }
  }
}
if (!n) { console.error('icon-link: 0 pages in ' + dist + ': nothing was checked, and an empty input is a failure, not a pass (Dr. Chow C9)'); process.exit(2); }
for (const [k, c] of seen) console.log(`FAIL ${k} (${c} page${c > 1 ? 's' : ''})`);
console.log(`icon-link: ${n} pages, ${seen.size} icon/link mismatch(es)`); process.exit(seen.size ? 1 : 0);

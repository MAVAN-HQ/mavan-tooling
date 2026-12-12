#!/usr/bin/env node
/* dupe-titles.cjs (PD-008 tightened, MyWellness 2026-12-11): no two indexable pages share a <title> or meta description,
 * compared the way search tools do: case, punctuation, ®/™ and filler words ("in", "the", "at", "with", "for") ignored.
 * Semrush flagged 7 pairs on the live site that the exact-match check passed ("VI Peel Leesburg,FL" vs "VI Peel Leesburg, FL").
 * Noindex pages and paginated archives (/page/N/) are skipped.
 *   node dupe-titles.cjs <dist>        exit 1 on any shared title/description
 */
const fs = require('fs'), path = require('path'); const { pages } = require('./serve-dist.cjs');
const dist = path.resolve(process.argv[2] || 'dist');
const norm = (s) => s.replace(/&amp;/g, '&').replace(/&#0?39;|&apos;|’/g, "'").replace(/&quot;/g, '"').toLowerCase().replace(/[®™]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\b(in|the|a|at|with|for)\b/g, ' ').replace(/\s+/g, ' ').trim();
const T = new Map(), D = new Map(); let n = 0;
for (const u of pages(dist)) {
  if (/\/page\/\d+\/$/.test(u)) continue;
  const h = fs.readFileSync(path.join(dist, u, 'index.html'), 'utf8'); if (/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(h)) continue; n++;
  const t = norm((h.match(/<title>([^<]*)<\/title>/) || [])[1] || ''), d = norm((h.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/) || [])[1] || '');
  if (t) (T.get(t) || T.set(t, []).get(t)).push(u); if (d) (D.get(d) || D.set(d, []).get(d)).push(u);
}
let bad = 0;
if (!n) { console.error('dupe-titles: 0 pages in ' + dist + ': nothing was checked, and an empty input is a failure, not a pass (Dr. Chow C9)'); process.exit(2); }
for (const [k, v] of T) if (v.length > 1) { bad++; console.log(`FAIL title "${k}": ${v.join(' , ')}`); }
for (const [k, v] of D) if (v.length > 1) { bad++; console.log(`FAIL description "${k.slice(0, 70)}...": ${v.join(' , ')}`); }
console.log(`dupe-titles: ${n} indexable pages, ${bad} shared title/description group(s)`); process.exit(bad ? 1 : 0);

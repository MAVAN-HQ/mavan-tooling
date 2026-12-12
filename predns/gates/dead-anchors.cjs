#!/usr/bin/env node
/* dead-anchors.cjs (PD-243 tightened, MyWellness 2026-12-11): every same-page #link in a menu or nav must have its
 * target id on that page. MyWellness's treatment pages share one scroll-spy menu; each page hid the sections it lacks
 * with hand-written CSS and missed some, so 124 items on 38 pages scrolled nowhere (same on live). Hidden items count
 * too: a hidden link is one CSS change from visible.
 *   node dead-anchors.cjs <dist>       exit 1 on any menu #link with no target on its page
 */
const fs = require('fs'), path = require('path'); const { pages } = require('./serve-dist.cjs');
const dist = path.resolve(process.argv[2] || 'dist');
const seen = new Map(); let n = 0, links = 0;
for (const u of pages(dist)) {
  const h = fs.readFileSync(path.join(dist, u, 'index.html'), 'utf8'); n++;
  const ids = new Set([...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  // menu/nav anchors: Elementor's anchor items, or any #link inside <nav> or a menu list
  const navs = [...h.matchAll(/<nav\b[\s\S]*?<\/nav>/g)].map((m) => m[0]).join('\n') + [...h.matchAll(/<a\b[^>]*class="[^"]*elementor-item-anchor[^"]*"[^>]*>/g)].map((m) => m[0]).join('\n');
  for (const m of navs.matchAll(/<a\b[^>]*\bhref="#([^"#]+)"/g)) {
    const id = decodeURIComponent(m[1]); if (/^(top|content|main|elementor-action)/.test(id) && ids.has(id)) continue; links++;
    if (!ids.has(id)) { const k = `#${id}`; const s = seen.get(k) || seen.set(k, new Set()).get(k); s.add(u); }
  }
}
if (!n) { console.error('dead-anchors: 0 pages in ' + dist + ': nothing was checked, and an empty input is a failure, not a pass (Dr. Chow C9)'); process.exit(2); }
let bad = 0; for (const [k, s] of seen) { bad += s.size; console.log(`FAIL ${k} has no target on ${s.size} page(s): ${[...s].slice(0, 4).join(' , ')}${s.size > 4 ? ' ...' : ''}`); }
console.log(`dead-anchors: ${n} pages, ${links} menu #links, ${bad} with no target`); process.exit(bad ? 1 : 0);

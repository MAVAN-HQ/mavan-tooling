// redirect-live.cjs <siteRepo> <https://deployed-host> : tests every vercel.json redirect on the REAL platform, not a local resolver.
//   node predns/redirect-live.cjs ../newera-new https://newera-new.vercel.app
// For each rule: request the source with a real value (patterns get a real segment, never the pattern text), expect the configured status,
// a Location that is the destination, and a destination that answers 200 in ONE hop (no chain, no loop). Also checks that every destination
// is not itself a redirect source, and that a 404 URL really returns 404. Read-only. Exit 1 on any failure.
const fs = require('fs'), path = require('path');
const repo = path.resolve(process.argv[2]); const host = process.argv[3].replace(/\/$/, '');
const v = JSON.parse(fs.readFileSync(path.join(repo, 'vercel.json'), 'utf8')); const rules = v.redirects || [];
const UA = 'Mozilla/5.0 redirect-test';
const real = (s) => s.replace(/:[A-Za-z_]+\*|:[A-Za-z_]+\+/g, 'real-example-page').replace(/:[A-Za-z_]+/g, 'real-value').replace(/\(\.\*\)/g, 'real-example-page');
const sub = (dest, src) => dest.replace(/:[A-Za-z_]+\*?\+?/g, 'real-example-page').replace(/\$1/g, 'real-example-page');
const get = async (p) => { const r = await fetch(host + p, { redirect: 'manual', headers: { 'user-agent': UA } }); return { s: r.status, loc: r.headers.get('location') }; };
const pool = async (items, n, fn) => { let i = 0; const out = []; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); await new Promise((r) => setTimeout(r, 120)); } })); return out; };
const sources = new Set(rules.map((r) => r.source));
(async () => {
  const fails = []; let ok = 0, skipped = 0;
  await pool(rules, 3, async (r) => {
    const src = real(r.source); const dest = r.destination.startsWith('http') ? r.destination : sub(r.destination, r.source);
    const want = r.statusCode || (r.permanent ? 308 : 307);
    try {
      let a = await get(src);
      if (r.has) { skipped++; return; }
      const locPath = a.loc ? (a.loc.startsWith('http') ? (() => { const u = new URL(a.loc); return (u.host === new URL(host).host ? u.pathname + u.search : a.loc); })() : a.loc) : null;
      if (![301, 302, 307, 308].includes(a.s)) return fails.push(`${r.source} -> ${a.s} (not a redirect) [tested ${src}]`);
      if (a.s !== want && !(want === 308 && a.s === 301)) fails.push(`${r.source} status ${a.s}, rule says ${want}`);
      if (locPath !== dest && locPath !== dest.replace(/\/$/, '')) return fails.push(`${r.source} goes to ${locPath}, rule says ${dest}`);
      if (!dest.startsWith('http')) { const b = await get(dest); if (b.s !== 200) fails.push(`${r.source} -> ${dest} answers ${b.s}${b.loc ? ' then ' + b.loc : ''} (not a single hop to a live page)`); else ok++; } else ok++;
    } catch (e) { fails.push(`${r.source} error ${e.message}`); }
  });
  const nf = await get('/this-page-does-not-exist-' + Date.now() + '/'); if (nf.s !== 404) fails.push(`unknown URL answers ${nf.s}, should be 404`);
  const chains = rules.filter((r) => sources.has(r.destination)); chains.forEach((r) => fails.push(`chain: ${r.source} -> ${r.destination} is itself a redirect source`));
  console.log(`${rules.length} rules on ${host}: ${ok} single-hop OK, ${skipped} conditional skipped, ${fails.length} failures`); fails.slice(0, 40).forEach((f) => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();

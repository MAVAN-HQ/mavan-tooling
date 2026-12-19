#!/usr/bin/env node
/* jsonld-business-nap.cjs (PD-487; Glow 2026-12-18, NewEra 2026-12-19): Google and Semrush validate every JSON-LD node on
 * its own, so a business-typed node (LocalBusiness, MedicalBusiness, Physician, Dentist, MedicalSpa, ...) that carries an
 * @id and properties of its own (an area page's areaServed) but no name or address is reported "structured data invalid",
 * whatever another node with the same @id says. Both sites inherited it from live (Rank Math/Yoast custom schema on the
 * area pages); the check had been manual, so it passed on NewEra until Semrush was read again.
 * A bare reference ({@id} or {@id, @type}) is a pointer, not a node, and is skipped.
 *   node jsonld-business-nap.cjs <site|dist>     exit 1 = a business node lacks name or address; exit 2 = no pages found
 *   node jsonld-business-nap.cjs --selftest      proves it fails on a planted node and passes on a fixed one
 */
const fs = require('fs'), path = require('path'), os = require('os');
const BIZ = /(^|[^a-z])(LocalBusiness|MedicalBusiness|MedicalClinic|MedicalSpa|MedicalOrganization|HealthAndBeautyBusiness|DaySpa|BeautySalon|Dentist|Physician|Optician)$/;

function scan(dist) {
  const pages = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else if (f.endsWith('.html')) pages.push(p); } })(dist);
  const bad = new Map(); let nodes = 0;
  for (const p of pages) {
    const h = fs.readFileSync(p, 'utf8');
    for (const m of h.matchAll(/<script[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
      let j; try { j = JSON.parse(m[1]); } catch { continue; } // invalid JSON is another gate's finding
      (function walk(o) { if (Array.isArray(o)) return o.forEach(walk); if (!o || typeof o !== 'object') return;
        const types = [].concat(o['@type'] || []).map(String);
        if (o['@id'] && types.some((t) => BIZ.test(t)) && Object.keys(o).length > 2) { nodes++;
          const miss = ['name', 'address'].filter((k) => !o[k]);
          if (miss.length) { const k = `${types.join(',')} ${o['@id']} (missing ${miss.join(' + ')})`; if (!bad.has(k)) bad.set(k, []); bad.get(k).push('/' + path.relative(dist, p).split(path.sep).join('/').replace(/index\.html$/, '')); } }
        Object.values(o).forEach(walk); })(j);
    }
  }
  return { pages: pages.length, nodes, bad };
}

function report(dist) {
  const r = scan(dist);
  if (!r.pages) { console.log(`jsonld-business-nap: no HTML pages under ${dist}`); return 2; }
  if (!r.bad.size) { console.log(`jsonld-business-nap: PASS (${r.pages} pages, ${r.nodes} business node(s), each with name and address)`); return 0; }
  console.log(`jsonld-business-nap: FAIL (${r.bad.size} business node(s) without name/address; validators report them invalid)`);
  for (const [k, v] of r.bad) console.log(`  ${k}: ${v.length} page(s), e.g. ${v.slice(0, 3).join(', ')}`);
  console.log('  fix: give the node the full business node\'s own name and the NAP address (parity cleanup rule jsonldBusinessNap)');
  return 1;
}

if (process.argv.includes('--selftest')) {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'jbn-')); const page = (o) => `<html><script type="application/ld+json">${JSON.stringify(o)}</script></html>`;
  const id = 'https://x.test/#physician', full = { '@type': 'Physician', '@id': id, name: 'X', address: { streetAddress: '1 Main' } };
  fs.mkdirSync(path.join(t, 'a')); fs.writeFileSync(path.join(t, 'index.html'), page({ '@graph': [full, { '@id': id }, { '@id': id, '@type': 'Physician' }] }));
  fs.writeFileSync(path.join(t, 'a', 'index.html'), page({ '@graph': [{ '@type': 'Physician', '@id': id, areaServed: [{ '@type': 'City', name: 'Y' }] }] }));
  const log = console.log; let out = ''; console.log = (s) => { out += s + '\n'; };
  const planted = report(t);
  fs.writeFileSync(path.join(t, 'a', 'index.html'), page({ '@graph': [{ '@type': 'Physician', '@id': id, name: 'X', address: { streetAddress: '1 Main' }, areaServed: [] }] }));
  const fixed = report(t); const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'jbn-empty-')); const none = report(empty);
  console.log = log; fs.rmSync(t, { recursive: true, force: true }); fs.rmSync(empty, { recursive: true, force: true });
  const ok = planted === 1 && /\/a\//.test(out) && fixed === 0 && none === 2;
  console.log(ok ? 'jsonld-business-nap --selftest: ok (planted node FAILs, bare references skipped, fixed node PASSes, empty dist refused)' : 'jsonld-business-nap --selftest: BROKEN\n' + out);
  process.exit(ok ? 0 : 1);
}
const arg = path.resolve(process.argv[2] || '.');
const dist = fs.existsSync(path.join(arg, 'dist')) ? path.join(arg, 'dist') : arg;
process.exit(report(dist));

#!/usr/bin/env node
/* jsonld-person-type.cjs (PD-509; Pittsburgh 2026-12-21): a JSON-LD node that describes a person (jobTitle,
 * honorificPrefix/Suffix, alumniOf, worksFor, givenName, familyName) but is typed only as a business (Physician,
 * MedicalBusiness, ...) is reported "structured data invalid" by Semrush and the Schema validator: those properties
 * belong to Person, and schema.org's Physician is an organization. Pittsburgh inherited it from live's /about/ schema
 * (Dr. Barad as @type Physician with jobTitle + honorificPrefix); Semrush flagged it the day of DNS.
 * Fix: type the node ['Person', '<the old type>'] (parity cleanup rule jsonldPersonType).
 *   node jsonld-person-type.cjs <site|dist>     exit 1 = a node has Person properties without the Person type; exit 2 = no pages
 *   node jsonld-person-type.cjs --selftest      proves it fails on a planted node and passes on a fixed one
 */
const fs = require('fs'), path = require('path'), os = require('os');
const PERSON_PROPS = ['jobTitle', 'honorificPrefix', 'honorificSuffix', 'alumniOf', 'worksFor', 'givenName', 'familyName'];
const PERSONISH = /(^|[^a-z])(Person|Patient)$/;

function scan(dist) {
  const pages = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else if (f.endsWith('.html')) pages.push(p); } })(dist);
  const bad = new Map(); let nodes = 0;
  for (const p of pages) {
    const h = fs.readFileSync(p, 'utf8');
    for (const m of h.matchAll(/<script[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
      let j; try { j = JSON.parse(m[1]); } catch { continue; } // invalid JSON is another gate's finding
      (function walk(o) { if (Array.isArray(o)) return o.forEach(walk); if (!o || typeof o !== 'object') return;
        const props = PERSON_PROPS.filter((k) => o[k] !== undefined);
        if (props.length && o['@type']) { nodes++;
          const types = [].concat(o['@type']).map(String);
          if (!types.some((t) => PERSONISH.test(t))) {
            const k = `${types.join(',')} ${o['@id'] || o.name || ''} (has ${props.join(', ')})`;
            if (!bad.has(k)) bad.set(k, []); bad.get(k).push('/' + path.relative(dist, p).split(path.sep).join('/').replace(/index\.html$/, ''));
          } }
        Object.values(o).forEach(walk); })(j);
    }
  }
  return { pages: pages.length, nodes, bad };
}

function report(dist) {
  const r = scan(dist);
  if (!r.pages) { console.log(`jsonld-person-type: no HTML pages under ${dist}`); return 2; }
  if (!r.bad.size) { console.log(`jsonld-person-type: PASS (${r.pages} pages, ${r.nodes} node(s) with person properties, each typed Person)`); return 0; }
  console.log(`jsonld-person-type: FAIL (${r.bad.size} node(s) with person properties but no Person type; validators report them invalid)`);
  for (const [k, v] of r.bad) console.log(`  ${k}: ${v.length} page(s), e.g. ${v.slice(0, 3).join(', ')}`);
  console.log("  fix: @type ['Person', <old type>] (parity cleanup rule jsonldPersonType)");
  return 1;
}

if (process.argv.includes('--selftest')) {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'jpt-')); const page = (o) => `<html><script type="application/ld+json">${JSON.stringify(o)}</script></html>`;
  fs.mkdirSync(path.join(t, 'about'));
  fs.writeFileSync(path.join(t, 'index.html'), page({ '@graph': [{ '@type': 'Physician', '@id': 'https://x.test/#clinic', name: 'Clinic', address: {} }] }));
  fs.writeFileSync(path.join(t, 'about', 'index.html'), page({ '@type': 'Physician', '@id': 'https://x.test/about/#physician', name: 'Dr. X', jobTitle: 'Owner', honorificPrefix: 'Dr.' }));
  const log = console.log; let out = ''; console.log = (s) => { out += s + '\n'; };
  const planted = report(t);
  fs.writeFileSync(path.join(t, 'about', 'index.html'), page({ '@type': ['Person', 'Physician'], '@id': 'https://x.test/about/#physician', name: 'Dr. X', jobTitle: 'Owner', honorificPrefix: 'Dr.' }));
  const fixed = report(t); const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'jpt-empty-')); const none = report(empty);
  console.log = log; fs.rmSync(t, { recursive: true, force: true }); fs.rmSync(empty, { recursive: true, force: true });
  const ok = planted === 1 && /\/about\//.test(out) && !/#clinic/.test(out) && fixed === 0 && none === 2;
  console.log(ok ? 'jsonld-person-type --selftest: ok (planted node FAILs, a business node without person props is left alone, Person-typed node PASSes, empty dist refused)' : 'jsonld-person-type --selftest: BROKEN\n' + out);
  process.exit(ok ? 0 : 1);
}
const arg = path.resolve(process.argv[2] || '.');
const dist = fs.existsSync(path.join(arg, 'dist')) ? path.join(arg, 'dist') : arg;
process.exit(report(dist));

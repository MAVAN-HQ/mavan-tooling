#!/usr/bin/env node
/**
 * Back-port check: every build still before DNS (predns/inflight.json) against the CURRENT registry.
 * A registry entry added after a build's last predns.cjs run is never asked of that build unless someone re-runs it
 * (Seen 2026-12-08: about 20 entries added by other builds after one build's pre-DNS pass were never asked of it; one,
 * old upload URLs 404 at DNS, surfaced only on a manual re-run.) add.cjs runs this after logging an entry, so the
 * threads to tell are named.
 *
 *   node predns/inflight.cjs [--root "D:/Claude Code Projects"]      exit 1 if any build has something to do
 *
 * Per build: (1) entries added since its last predns run (from inventory/predns/predns-report.json registrySize/date),
 * (2) applicable MANUAL entries with no sign-off (ok or waived) in its predns-signoff.json. Applicability uses the same
 * rule as predns.cjs (appliesTo, requires, type/forms/cms from inflight.json). Reads files only; runs nothing.
 */
const fs = require('fs'), path = require('path');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const ROOT = path.resolve(arg('root', path.join(__dirname, '..', '..')));
const reg = JSON.parse(fs.readFileSync(path.join(__dirname, 'registry.json'), 'utf8'));
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'inflight.json'), 'utf8'));
let todo = 0;
for (const b of cfg.builds) {
  const dir = path.join(ROOT, b.dir);
  if (!fs.existsSync(dir)) { console.log(`?? ${b.dir}: folder not found under ${ROOT}`); todo++; continue; }
  const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return null; } };
  const so = read('predns-signoff.json') || {}; const rep = read('inventory/predns/predns-report.json');
  const flags = { forms: !!b.forms, cms: !!b.cms };
  // same stage rule as predns.cjs (default --stage post-build): live/cutover entries are launch-day work, counted apart
  const RANK = { 'post-build': 1, live: 2, cutover: 3 }; const later = (e) => (RANK[e.stage || 'post-build'] || 1) > 1;
  const applies0 = (e) => { const ap = e.appliesTo || 'all'; return (ap === 'all' || ap === b.type || (ap === 'cms-sites' && flags.cms) || (ap === 'forms-sites' && flags.forms)) && (e.requires || []).every((f) => flags[f]); };
  const applies = (e) => applies0(e) && !later(e);
  const signed = (e) => so[e.id] && ['ok', 'waived'].includes(so[e.id].status);
  // new since the last run: registry entries past the size the last report saw (ids only grow), or first seen after it
  const lastN = rep ? rep.registrySize : 0; const lastDate = rep ? rep.generated.slice(0, 10) : '';
  const fresh = reg.filter((e, i) => applies(e) && (!rep || i >= lastN || (e.firstSeen && e.firstSeen.date > lastDate)));
  const unsigned = reg.filter((e) => applies(e) && e.manual && !signed(e));
  const head = `${b.dir}: last predns run ${rep ? lastDate + ' (' + lastN + ' entries)' : 'NEVER'}; registry now ${reg.length}`;
  if (!fresh.length && !unsigned.length) { console.log(`OK  ${head}`); continue; }
  todo++; console.log(`DO  ${head}`);
  if (!rep) { console.log(`    never run: ${reg.filter(applies).length} entries apply, ${Object.keys(so).length} signed so far -> run predns.cjs on this build (full list in its report)`); continue; }
  if (fresh.length) console.log(`    ${fresh.length} new since that run: ${fresh.map((e) => e.id).join(' ')}  -> re-run predns.cjs on this build`);
  const launchDay = reg.filter((e) => applies0(e) && later(e) && e.manual && !signed(e));
  if (launchDay.length) console.log(`    ${launchDay.length} launch-day/cutover manual entries (sign on the day): ${launchDay.map((e) => e.id).join(' ')}`);
  if (unsigned.length) console.log(`    ${unsigned.length} manual without sign-off: ${unsigned.map((e) => e.id).join(' ')}`);
}
console.log(todo ? `\n${todo} build(s) need the registry re-run or sign-offs. Tell each build's thread; do not sign another build's entries from here.` : '\nEvery in-flight build is current with the registry.');
process.exitCode = todo ? 1 : 0;

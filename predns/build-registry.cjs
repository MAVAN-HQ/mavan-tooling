#!/usr/bin/env node
/* build-registry.cjs: merge consolidated entry files into registry.json + REGISTRY.md, validating hard.
 *   node predns/build-registry.cjs <dir containing final_*.json> [--keep-ids]
 * Refuses (exit 1) on: bad class/severity, duplicate titles, an entry with no auto/coveredBy/manual, a coveredBy that is not a gate
 * entry, a regex that does not compile, or a dist-forbid/dist-require/repo-forbid whose selftest snippets do not behave
 * (the `fail` snippet must trip the check, the `pass` snippet must not). So every regex check in the registry is proven able to fail.
 * IDs: PD-001... assigned in class order then title order; with --keep-ids existing ids in registry.json are reused by title.
 */
const fs = require('fs'), path = require('path');
const dir = path.resolve(process.argv[2] || '.'); const keep = process.argv.includes('--keep-ids');
const OUT = path.join(__dirname, 'registry.json');
const CLASSES = ['seo', 'content', 'redirects', 'forms', 'tracking', 'legal-privacy', 'security-headers', 'images-media', 'layout-visual', 'interaction', 'a11y', 'performance', 'build-hygiene', 'cms-sanity', 'dns-infra', 'schema-structured-data', 'process'];
const KINDS = ['dist-forbid', 'dist-require', 'dist-file', 'repo-forbid', 'url-status', 'url-header', 'url-body', 'gate'];
const GATES = [
  { id: 'PD-GATE-1', title: "Site regression gates pass (scripts/test-gates.mjs)", class: 'build-hygiene', severity: 'blocker', symptom: 'A regression that an earlier fix already guards against comes back.', cause: 'Hard and counted gates in the site repo are not run before cutover.', fix: 'Run scripts/test-gates.mjs on the current build; it covers titles/descriptions vs the sheet, one visible H1, staging hosts, WordPress paths, redirect loops/chains, tracking leaks, hidden header/footer, robots/404/favicon/sitemap.', check: 'node scripts/test-gates.mjs exits 0', appliesTo: 'all', stage: 'post-build', firstSeen: { client: 'Balance', date: '2026-10' }, recurrences: [], auto: { kind: 'gate', cmd: 'node scripts/test-gates.mjs', cwd: 'site', timeoutSec: 900 } },
  { id: 'PD-GATE-2', title: 'QA engine finds no layout or runtime faults (qa/run.cjs)', class: 'layout-visual', severity: 'blocker', symptom: 'Overflow, clipped text, distorted images, console errors, failed requests, small tap targets, heading-order faults ship.', cause: 'Visual faults are only caught by looking at pages one at a time.', fix: 'Run the baseline-free QA engine on dist/; any live fault fails. Smells are reported, not failing.', check: 'node qa/run.cjs --dist exits 0 (read qa-out/report.md for smells)', appliesTo: 'all', stage: 'post-build', firstSeen: { client: 'Marylebone', date: '2026-11' }, recurrences: [], auto: { kind: 'gate', cmd: 'node predns/gates/qa-sample.cjs "{{site}}"', cwd: 'tooling', timeoutSec: 1500 } },
  { id: 'PD-GATE-3', title: 'Launch audit has no HIGH findings (scripts/diff/launch-audit.mjs)', class: 'seo', severity: 'blocker', symptom: 'Missing meta, canonicals, schema or sitemap coverage, staging links, invalid schema.', cause: 'launch-audit.mjs only prints; nobody was failing on it.', fix: 'Run via the wrapper predns/gates/launch-audit-high.cjs which exits 1 on any HIGH finding.', check: 'wrapper exits 0', appliesTo: 'all', stage: 'post-build', firstSeen: { client: 'NewEra', date: '2026-10' }, recurrences: [], auto: { kind: 'gate', cmd: 'node predns/gates/launch-audit-high.cjs "{{site}}"', cwd: 'tooling', timeoutSec: 300 } },
];
const files = fs.readdirSync(dir).filter((f) => /^final_.*\.json$/.test(f)).sort(); if (!files.length) { console.error('no final_*.json in ' + dir); process.exit(1); }
let all = []; for (const f of files) for (const e of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) all.push({ ...e, _file: f });
const errs = []; const err = (e, m) => errs.push(`${e._file}: "${e.title}": ${m}`);
const seen = new Map(); const V = (s) => String(s || '');
const visible = (h) => h.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
for (const e of all) {
  if (!CLASSES.includes(e.class)) err(e, 'bad class ' + e.class); if (!['blocker', 'high', 'medium'].includes(e.severity)) err(e, 'bad severity ' + e.severity);
  const k = V(e.title).trim().toLowerCase(); if (!k) err(e, 'no title'); if (seen.has(k)) err(e, `duplicate title (also in ${seen.get(k)})`); seen.set(k, e._file);
  if (!e.symptom || !e.fix) err(e, 'symptom and fix are required');
  if ([e.auto, e.coveredBy, e.manual].filter(Boolean).length < 1) err(e, 'needs auto, coveredBy or manual'); if (e.auto && e.coveredBy) err(e, 'auto and coveredBy are mutually exclusive (manual may accompany either)');
  if (e.coveredBy && !GATES.some((g) => g.id === e.coveredBy)) err(e, 'coveredBy must be PD-GATE-1/2/3');
  if (e.manual && !(e.manual.step && e.manual.evidence)) err(e, 'manual needs step and evidence');
  if (e.auto) {
    if (!KINDS.includes(e.auto.kind)) { err(e, 'unknown auto kind ' + e.auto.kind); continue; }
    if (e.auto.kind === 'gate' && !(e.auto.cmd && e.auto.timeoutSec)) err(e, 'gate kind needs cmd and timeoutSec (slow commands must say so)');
    for (const rk of ['regex', 'forbidRegex', 'pathRegex']) if (e.auto[rk]) { try { new RegExp(e.auto[rk], e.auto.flags || 'i'); } catch (x) { err(e, `${rk} does not compile: ${x.message}`); } }
    if (['dist-forbid', 'dist-require', 'repo-forbid'].includes(e.auto.kind)) {
      if (!e.selftest || e.selftest.fail === undefined || e.selftest.pass === undefined) { err(e, 'regex check needs selftest {fail,pass}'); continue; }
      let re; try { re = new RegExp(e.auto.regex, e.auto.flags || 'i'); } catch { continue; }
      const t = (s) => (e.auto.scope === 'text' ? visible(s) : s); const hitFail = re.test(t(e.selftest.fail)), hitPass = re.test(t(e.selftest.pass));
      if (e.auto.kind === 'dist-require') { if (hitFail) err(e, 'selftest: the `fail` snippet (missing the thing) must NOT match a require regex'); if (!hitPass) err(e, 'selftest: the `pass` snippet must match a require regex'); }
      else { if (!hitFail) err(e, 'selftest: forbid regex does not match its own `fail` snippet (check cannot fail)'); if (hitPass) err(e, 'selftest: forbid regex matches its `pass` snippet (false positive)'); }
    }
  }
}
if (errs.length) { console.error(`${errs.length} problem(s):\n` + errs.map((x) => '  ' + x).join('\n')); process.exit(1); }
const prior = keep && fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : []; const idByTitle = new Map(prior.map((p) => [p.title.toLowerCase(), p.id]));
let next = Math.max(0, ...prior.map((p) => Number(String(p.id).replace(/\D/g, '')) || 0)) + 1;
all.sort((a, b) => CLASSES.indexOf(a.class) - CLASSES.indexOf(b.class) || V(a.title).localeCompare(V(b.title)));
const entries = all.map((e) => { const { _file, _src, ...rest } = e; const id = idByTitle.get(rest.title.toLowerCase()) || 'PD-' + String(next++).padStart(3, '0'); return { id, ...rest, recurrences: rest.recurrences || [], stage: rest.stage || 'post-build', requires: rest.requires || [] }; });
const reg = [...GATES, ...entries]; fs.writeFileSync(OUT, JSON.stringify(reg, null, 1));
const sevRank = { blocker: 0, high: 1, medium: 2 }; const how = (e) => (e.coveredBy ? 'gate ' + e.coveredBy : e.auto ? 'auto ' + e.auto.kind : 'manual');
const md = ['# MAVAN pre-DNS registry', '', `Generated ${new Date().toISOString().slice(0, 10)}. ${reg.length} entries. Each is a problem we have already hit. \`node predns/predns.cjs --site <repo>\` must pass before DNS.`, '', 'Every entry: **how it is checked** (auto = script, gate = covered by an umbrella gate, manual = signed line in predns-signoff.json). A repeat of a logged problem means its check was too weak: tighten it, do not just re-fix the site.', ''];
for (const c of CLASSES) { const es = reg.filter((e) => e.class === c).sort((a, b) => sevRank[a.severity] - sevRank[b.severity]); if (!es.length) continue; md.push(`## ${c} (${es.length})`, '', '| ID | Sev | Problem | Check | First seen | Hit again |', '|---|---|---|---|---|---|'); for (const e of es) md.push(`| ${e.id} | ${e.severity} | ${e.title.replace(/\|/g, '/')} | ${how(e)} | ${(e.firstSeen && e.firstSeen.client) || ''} ${(e.firstSeen && e.firstSeen.date) || ''} | ${(e.recurrences || []).length} |`); md.push(''); }
fs.writeFileSync(path.join(__dirname, 'REGISTRY.md'), md.join('\n'));
const tally = {}; reg.forEach((e) => (tally[how(e).split(' ')[0]] = (tally[how(e).split(' ')[0]] || 0) + 1)); console.log(`registry.json: ${reg.length} entries`, JSON.stringify(tally));

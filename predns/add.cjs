#!/usr/bin/env node
/* add.cjs: log a new problem into the pre-DNS registry. Run it in the SAME commit as the fix.
 *
 *   node predns/add.cjs --title "..." --class seo --severity blocker --client NewEra \
 *     --symptom "..." --cause "..." --fix "..." --check "..." \
 *     --auto '{"kind":"dist-forbid","regex":"...","scope":"text"}' --selftest '{"fail":"...","pass":"..."}'
 *     (or, for a check a person must sign off:  --manual "the step to verify" [--evidence "what to record"])
 *     [--applies all|migration|new-build|cms-sites|forms-sites] [--stage post-build|live|cutover] [--requires cms,forms]
 *
 *   node predns/add.cjs --client X --recurrence-of PD-012 [--note "..."]   # same problem again: the check was too weak, tighten it
 *
 * Refuses: no check, unknown class, unknown auto kind, a regex that does not compile, or a regex check whose --selftest does not
 * prove it can fail (the `fail` snippet must trip it, the `pass` snippet must not; for dist-require the reverse).
 */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const argv = process.argv.slice(2); const g = (k, d = '') => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const REG = path.join(__dirname, 'registry.json'); const reg = JSON.parse(fs.readFileSync(REG, 'utf8'));
const CLASSES = ['seo', 'content', 'redirects', 'forms', 'tracking', 'legal-privacy', 'security-headers', 'images-media', 'layout-visual', 'interaction', 'a11y', 'performance', 'build-hygiene', 'cms-sanity', 'dns-infra', 'schema-structured-data', 'process'];
const KINDS = ['dist-forbid', 'dist-require', 'dist-file', 'repo-forbid', 'url-status', 'url-header', 'url-body', 'gate'];
const today = new Date().toISOString().slice(0, 10), client = g('client'); const die = (m) => { console.error('add.cjs: ' + m); process.exit(1); };
const save = () => { fs.writeFileSync(REG, JSON.stringify(reg, null, 1)); cp.spawnSync('node', [path.join(__dirname, 'render.cjs')]); };
if (!client) die('--client is required (which site surfaced it)');

const rec = g('recurrence-of');
if (rec) {
  const e = reg.find((x) => x.id === rec); if (!e) die('no entry ' + rec);
  e.recurrences = e.recurrences || []; e.recurrences.push({ client, date: today, note: g('note') }); save();
  console.log(`recurrence logged on ${rec} (${e.title}); it now has ${e.recurrences.length}. A repeat means the check did not catch it: tighten the check.`); process.exit(0);
}

const title = g('title'), cls = g('class'), sev = g('severity', 'high');
if (!title || !g('symptom') || !g('fix')) die('--title, --symptom and --fix are required');
if (!CLASSES.includes(cls)) die('--class must be one of ' + CLASSES.join(', '));
if (!['blocker', 'high', 'medium'].includes(sev)) die('bad --severity');

let auto = null, selftest = null;
if (g('auto')) {
  try { auto = JSON.parse(g('auto')); } catch (e) { die('--auto is not valid JSON'); }
  if (!KINDS.includes(auto.kind)) die('auto.kind must be one of ' + KINDS.join(', '));
  if (['dist-forbid', 'dist-require', 'repo-forbid'].includes(auto.kind)) {
    let st; try { st = JSON.parse(g('selftest')); } catch (e) { die('regex checks need --selftest with a JSON object {"fail": a snippet the check must flag, "pass": a snippet it must not}'); }
    let re; try { re = new RegExp(auto.regex, auto.flags || 'i'); } catch (e) { die('regex does not compile: ' + e.message); }
    const vis = (h) => h.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ');
    const t = (s) => (auto.scope === 'text' ? vis(s) : s); const f = re.test(t(st.fail)), p = re.test(t(st.pass));
    if (auto.kind === 'dist-require') { if (f || !p) die('selftest: a require regex must NOT match the fail snippet and MUST match the pass snippet'); }
    else if (!f || p) die('selftest: a forbid regex must match the fail snippet and NOT the pass snippet (otherwise it cannot fail, or it false-positives)');
    selftest = st;
  }
} else if (!g('manual')) die('give --auto (a runnable check) or --manual (the step a person must sign off)');

const dup = reg.find((x) => x.title.toLowerCase() === title.toLowerCase()); if (dup) die(`already logged as ${dup.id}; use --recurrence-of ${dup.id}`);
const n = Math.max(0, ...reg.map((x) => Number(String(x.id).replace(/\D/g, '')) || 0)) + 1; const id = 'PD-' + String(n).padStart(3, '0');
const e = { id, title, class: cls, severity: sev, symptom: g('symptom'), cause: g('cause'), fix: g('fix'), check: g('check') || g('manual'), appliesTo: g('applies', 'all'), ...(g('stage') ? { stage: g('stage') } : {}), ...(g('requires') ? { requires: g('requires').split(',') } : {}), firstSeen: { client, date: today }, recurrences: [] };
if (auto) e.auto = auto; if (selftest) e.selftest = selftest; if (!auto) e.manual = { step: g('manual'), evidence: g('evidence') || 'note what was verified' };
reg.push(e); save(); console.log(`logged ${id}: ${title} (${auto ? 'auto ' + auto.kind : 'manual'}). Commit predns/registry.json with the fix.`);
// back-port (2026-12-08): a new entry is never asked of builds already past their pre-DNS run unless someone says so
console.log('\nIn-flight builds this entry must reach (predns/inflight.json):'); require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, 'inflight.cjs')], { stdio: 'inherit' });

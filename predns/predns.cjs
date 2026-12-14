#!/usr/bin/env node
/* predns.cjs: the pre-DNS gate. A site may not go to DNS until this exits 0 against its CURRENT build.
 *
 *   node predns/predns.cjs --site ../some-site [--url https://staging.example] [--type migration|new-build] [--cms] [--forms] [--stage post-build|live|cutover]
 *
 * Every entry in registry.json is a problem we have already hit once. Entries carry either an `auto` spec (run by this
 * file) or `manual` (needs a signed line in <site>/predns-signoff.json). Nothing is skipped silently:
 *   PASS         auto check ran and found no problem
 *   FAIL         auto check found the problem
 *   ERROR        auto check could not run (counts as a failure: an unrun check is not a pass)
 *   SIGNED       manual entry signed off in predns-signoff.json
 *   WAIVED       explicitly waived in predns-signoff.json with who/why (listed in the report)
 *   UNSIGNED     manual entry with no sign-off (counts as a failure)
 *   N/A          entry does not apply to this site (flags from the command line)
 * Exit 0 only when every applicable entry is PASS, SIGNED, WAIVED or N/A.
 * The report records git SHA and a hash of dist/, so a stale report cannot be used for a later build.
 *
 * coveredBy: "PD-GATE-n" takes the result of an umbrella gate entry (a failing gate fails every entry it covers).
 * auto kinds (see README.md): dist-forbid, dist-require, dist-file, repo-forbid, url-status, url-header, url-body, gate.
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), cp = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const SITE = path.resolve(opt('site', '.')), URLBASE = (opt('url', '') || '').replace(/\/$/, ''), TYPE = opt('type', 'migration');
const FLAGS = { cms: !!opt('cms', false), forms: !!opt('forms', false) }; const STAGE = opt('stage', 'post-build');
const REGISTRY = path.resolve(opt('registry', path.join(__dirname, 'registry.json'))); const DIST = path.join(SITE, 'dist');
const SIGNOFF = path.resolve(opt('signoff', path.join(SITE, 'predns-signoff.json')));
const OUT = path.resolve(opt('out', path.join(SITE, 'inventory', 'predns')));
const QUICK = !!opt('quick', false); // iterate fast: skips the slow gates (clean-checkout build, QA sample, npm audit). Report is marked NOT VALID FOR DNS.
const STAGE_RANK ={ 'post-build': 1, live: 2, cutover: 3 };

const walk = (d, filt, acc = []) => { if (!fs.existsSync(d)) return acc; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name === 'node_modules' || e.name === '.git') continue; walk(p, filt, acc); } else if (!filt || filt(p)) acc.push(p); } return acc; };
const rel = (p) => path.relative(SITE, p).replace(/\\/g, '/');
const visibleText = (html) => html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const rx = (s, f) => new RegExp(s, f || 'i');
const pages = () => walk(DIST, (p) => p.endsWith('.html'));
const sha = () => { try { return cp.execSync('git rev-parse --short HEAD', { cwd: SITE, encoding: 'utf8' }).trim(); } catch { return 'no-git'; } };
const distHash = () => { const h = crypto.createHash('sha1'); for (const p of walk(DIST).sort()) { h.update(rel(p)); h.update(fs.readFileSync(p)); } return h.digest('hex').slice(0, 12); };
const fetchText = async (p, o = {}) => { const r = await fetch(URLBASE + p, { redirect: o.redirect || 'manual', headers: { 'user-agent': 'predns-gate' } }); return { status: r.status, headers: r.headers, body: o.noBody ? '' : await r.text() }; };

const kinds = {
  async 'dist-forbid'(a) { // regex must match NO page. scope: html (raw) | text (visible text). pathRegex limits pages.
    const files = pages(); if (!files.length) return { status: 'ERROR', detail: 'no dist/ pages found: build first' };
    const re = rx(a.regex, a.flags), hits = [];
    for (const f of files) { if (a.pathRegex && !rx(a.pathRegex).test(rel(f))) continue; const raw = fs.readFileSync(f, 'utf8'); if (re.test(a.scope === 'text' ? visibleText(raw) : raw)) hits.push(rel(f)); }
    return hits.length ? { status: 'FAIL', detail: `${hits.length} page(s): ${hits.slice(0, 5).join(', ')}` } : { status: 'PASS' };
  },
  async 'dist-require'(a) { // regex must match EVERY (selected) page
    const files = pages().filter((f) => !a.pathRegex || rx(a.pathRegex).test(rel(f))); if (!files.length) return { status: 'ERROR', detail: 'no pages selected' };
    const re = rx(a.regex, a.flags), miss = files.filter((f) => !re.test(a.scope === 'text' ? visibleText(fs.readFileSync(f, 'utf8')) : fs.readFileSync(f, 'utf8'))).map(rel);
    return miss.length ? { status: 'FAIL', detail: `${miss.length} page(s) missing: ${miss.slice(0, 5).join(', ')}` } : { status: 'PASS' };
  },
  async 'dist-file'(a) { // files that must exist (mode require) or must not (mode forbid); globs not supported, use exact paths or regex on rel path
    const all = walk(DIST).map((p) => path.relative(DIST, p).replace(/\\/g, '/'));
    if (a.require) { const miss = a.require.filter((r) => !all.includes(r)); if (miss.length) return { status: 'FAIL', detail: 'missing: ' + miss.join(', ') }; }
    if (a.forbidRegex) { const re = rx(a.forbidRegex), hit = all.filter((p) => re.test(p)); if (hit.length) return { status: 'FAIL', detail: `${hit.length} file(s): ${hit.slice(0, 5).join(', ')}` }; }
    return { status: 'PASS' };
  },
  async 'repo-forbid'(a) { // regex must not match source files (glob by extension list)
    const exts = a.exts || ['.astro', '.ts', '.tsx', '.js', '.mjs', '.css', '.json', '.md'], re = rx(a.regex, a.flags), root = path.join(SITE, a.dir || 'src');
    const files = walk(root, (p) => exts.includes(path.extname(p)) && !(a.skipRegex && rx(a.skipRegex).test(rel(p)))); if (!files.length) return { status: 'ERROR', detail: 'no source files under ' + (a.dir || 'src') };
    const hits = files.filter((f) => re.test(fs.readFileSync(f, 'utf8'))).map(rel);
    return hits.length ? { status: 'FAIL', detail: `${hits.length} file(s): ${hits.slice(0, 5).join(', ')}` } : { status: 'PASS' };
  },
  async 'url-status'(a) { if (!URLBASE) return { status: 'ERROR', detail: 'needs --url' }; const bad = []; for (const p of a.paths) { const r = await fetchText(p, { noBody: true }); if (!(a.expect || [200]).includes(r.status)) bad.push(`${p}=${r.status}`); } return bad.length ? { status: 'FAIL', detail: bad.join(', ') } : { status: 'PASS' }; },
  async 'url-header'(a) { if (!URLBASE) return { status: 'ERROR', detail: 'needs --url' }; const r = await fetchText(a.path || '/', { noBody: true }); const v = r.headers.get(a.header) || ''; const ok = a.mode === 'forbid' ? !rx(a.regex).test(v) : rx(a.regex).test(v); return ok ? { status: 'PASS' } : { status: 'FAIL', detail: `${a.header}: "${v}"` }; },
  async 'url-body'(a) { if (!URLBASE) return { status: 'ERROR', detail: 'needs --url' }; const bad = []; for (const p of a.paths) { const r = await fetchText(p); const hit = rx(a.regex, a.flags).test(a.scope === 'text' ? visibleText(r.body) : r.body); if (a.mode === 'forbid' ? hit : !hit) bad.push(p); } return bad.length ? { status: 'FAIL', detail: bad.slice(0, 5).join(', ') } : { status: 'PASS' }; },
  async gate(a) { // run an existing tool; exit 0 = pass. {{site}} and {{dist}} are substituted.
    const cmd = a.cmd.replace(/\{\{site\}\}/g, SITE).replace(/\{\{dist\}\}/g, DIST).replace(/\{\{url\}\}/g, URLBASE);
    const r = cp.spawnSync(cmd, { shell: true, cwd: a.cwd === 'tooling' ? path.resolve(__dirname, '..') : SITE, encoding: 'utf8', timeout: (a.timeoutSec || 600) * 1000 });
    if (r.error) return { status: 'ERROR', detail: String(r.error.message).slice(0, 200) };
    return r.status === 0 ? { status: 'PASS' } : { status: 'FAIL', detail: ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-6).join(' | ').slice(0, 400) };
  },
};

(async () => {
  const registry = JSON.parse(fs.readFileSync(REGISTRY, 'utf8')); const signoff = fs.existsSync(SIGNOFF) ? JSON.parse(fs.readFileSync(SIGNOFF, 'utf8')) : {};
  if (!fs.existsSync(DIST)) { console.error('No dist/ in ' + SITE + ': build first.'); process.exit(2); }
  const results = [];
  for (const e of registry) {
    const ap = e.appliesTo || 'all'; const sk = (e.requires || []);
    const applies = (ap === 'all' || ap === TYPE || (ap === 'cms-sites' && FLAGS.cms) || (ap === 'forms-sites' && FLAGS.forms)) && sk.every((f) => FLAGS[f]) && (STAGE_RANK[e.stage || 'post-build'] <= STAGE_RANK[STAGE] || e.stage === undefined);
    const base = { id: e.id, title: e.title, class: e.class, severity: e.severity };
    if (!applies) { results.push({ ...base, status: 'N/A' }); continue; }
    if (e.coveredBy) { results.push({ ...base, status: 'COVERED', by: e.coveredBy }); continue; }
    const so = signoff[e.id];
    if (so && so.status === 'waived') { results.push({ ...base, status: 'WAIVED', detail: `${so.by || '?'} ${so.date || ''}: ${so.note || 'NO REASON GIVEN'}` }); continue; }
    if (QUICK && e.auto && e.auto.kind === 'gate' && (/clean-build|qa-sample|npm audit/.test(e.auto.cmd) || (e.auto.timeoutSec || 0) >= 900)) { results.push({ ...base, status: 'SKIPPED', detail: 'slow gate skipped by --quick' }); continue; }
    if (e.auto && kinds[e.auto.kind]) {
      try { const r = await kinds[e.auto.kind](e.auto); results.push({ ...base, ...r }); } catch (err) { results.push({ ...base, status: 'ERROR', detail: String(err.message || err).slice(0, 200) }); }
    } else if (e.auto) results.push({ ...base, status: 'ERROR', detail: 'unknown auto kind ' + e.auto.kind });
    else results.push(so && so.status === 'ok' && so.by && so.date ? { ...base, status: 'SIGNED', detail: `${so.by} ${so.date}${so.note ? ': ' + so.note : ''}` } : { ...base, status: 'UNSIGNED', detail: 'MANUAL: ' + ((e.manual && e.manual.step) || e.check || '') });
  }
  // entries covered by an umbrella gate take that gate's result. A covering gate that is N/A or missing is an ERROR, never a pass.
  for (const r of results) if (r.status === 'COVERED') { const g = results.find((x) => x.id === r.by); if (g && g.status === 'SKIPPED') { r.status = 'SKIPPED'; r.detail = 'covering gate ' + r.by + ' skipped by --quick'; } else if (g && ['PASS', 'FAIL', 'ERROR'].includes(g.status)) { r.status = g.status; r.detail = 'via ' + r.by + (g.detail ? ': ' + g.detail : ''); } else { r.status = 'ERROR'; r.detail = 'covering gate ' + r.by + ' did not run (' + (g ? g.status : 'missing') + ')' + (g && g.status === 'WAIVED' ? ": a waived umbrella gate is never run, so every entry it covers errors. Un-waive it and put each decided item in the gate's own allowlist (PD-GATE-2: inventory/predns/qa-suppressions.json; kit visualKnown / evidenceKnown / skipGates, each with its reason)" : ''); } }
  // an entry with BOTH an automatic check (or covering gate) and a manual block needs the script to pass AND a signed line.
  for (const r of results) { const e = registry.find((x) => x.id === r.id); if (e && e.manual && (e.auto || e.coveredBy) && r.status === 'PASS') { const so = signoff[e.id]; if (so && so.status === 'ok' && so.by && so.date) { r.status = 'PASS'; r.detail = 'auto pass + signed ' + so.by + ' ' + so.date; } else { r.status = 'UNSIGNED'; r.detail = 'auto passed; ALSO needs manual: ' + e.manual.step; } } }
  const bad = results.filter((r) => ['FAIL', 'ERROR', 'UNSIGNED'].includes(r.status)); const tally = {}; results.forEach((r) => (tally[r.status] = (tally[r.status] || 0) + 1));
  const report = { generated: new Date().toISOString(), site: path.basename(SITE), gitSha: sha(), distHash: distHash(), type: TYPE, flags: FLAGS, stage: STAGE, registrySize: registry.length, tally, quick: QUICK, passed: bad.length === 0 && !results.some((r) => r.status === 'SKIPPED'), results };
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'predns-report.json'), JSON.stringify(report, null, 1));
  const md = [`# Pre-DNS report: ${report.site}`, '', `Generated ${report.generated} | git ${report.gitSha} | dist ${report.distHash} | type ${TYPE} | stage ${STAGE}`, '', `**${report.passed ? 'PASSED' : 'BLOCKED'}**${QUICK ? ' (QUICK RUN: slow gates skipped, NOT VALID FOR DNS)' : ''} ${JSON.stringify(tally)}`, '', ...['FAIL', 'ERROR', 'UNSIGNED', 'SKIPPED', 'WAIVED'].flatMap((s) => { const rs = results.filter((r) => r.status === s && !/^via PD-GATE-/.test(r.detail || '')); return rs.length ? [`## ${s} (${rs.length})`, ...rs.map((r) => `- [${r.severity}] ${r.id} ${r.title}${r.detail ? ' :: ' + r.detail : ''}`), ''] : []; })];
  // failures that exist only because an umbrella gate failed: show the gate's output once, then the entries it blocks.
  const viaGate = results.filter((r) => ['FAIL', 'ERROR'].includes(r.status) && /^via PD-GATE-/.test(r.detail || '')); const byGate = {};
  for (const r of viaGate) (byGate[r.detail.match(/^via (PD-GATE-\d)/)[1]] = byGate[r.detail.match(/^via (PD-GATE-\d)/)[1]] || []).push(r);
  for (const [gid, rs] of Object.entries(byGate)) { const gr = results.find((x) => x.id === gid); md.push(`## Blocked by ${gid} (${rs.length} covered entries fail with it)`, '', `${gr ? gr.title : gid}: ${gr && gr.detail ? gr.detail : ''}`, '', 'Covered entries: ' + rs.map((x) => x.id).join(', '), ''); }
  fs.writeFileSync(path.join(OUT, 'predns-report.md'), md.join('\n'));
  console.log(md.slice(0, 5).join('\n')); Object.entries(byGate).forEach(([gid, rs]) => console.log(`  GATE FAIL ${gid}: ${(results.find((x) => x.id === gid) || {}).detail || ''} (blocks ${rs.length} covered entries)`));
  bad.filter((r) => !/^via PD-GATE-/.test(r.detail || '')).slice(0, 40).forEach((r) => console.log(`  ${r.status} [${r.severity}] ${r.id} ${r.title}${r.detail ? ' :: ' + r.detail : ''}`)); if (bad.length > 40) console.log(`  ... and ${bad.length - 40} more, see ${path.join(OUT, 'predns-report.md')}`);
  process.exit(bad.length ? 1 : report.passed ? 0 : 3); // 3 = nothing failed but slow gates were skipped (--quick): not valid for DNS
})();

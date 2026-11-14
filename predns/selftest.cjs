#!/usr/bin/env node
/* selftest.cjs: proves the pre-DNS runner can fail. Plants one defect per check kind in a throwaway site, then a clean
 * site, and asserts: every planted defect is caught, the clean site passes, an unsigned manual entry blocks, a signed
 * one clears, a waiver without a reason is flagged, and an unknown check kind is an ERROR (not a silent pass).
 * Run before trusting any change to predns.cjs.   node predns/selftest.cjs
 */
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const RUN = path.join(__dirname, 'predns.cjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'predns-'));
const mk = (root, files) => { for (const [p, c] of Object.entries(files)) { const f = path.join(root, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, c); } };
const registry = [
  { id: 'T-1', title: 'staging host in pages', class: 'seo', severity: 'blocker', auto: { kind: 'dist-forbid', regex: 'vercel\\.app|staging\\.' } },
  { id: 'T-2', title: 'canonical on every page', class: 'seo', severity: 'blocker', auto: { kind: 'dist-require', regex: '<link rel="canonical"' } },
  { id: 'T-3', title: 'lorem ipsum visible', class: 'content', severity: 'blocker', auto: { kind: 'dist-forbid', regex: 'lorem ipsum', scope: 'text' } },
  { id: 'T-4', title: 'robots.txt present, no wp-admin files', class: 'seo', severity: 'high', auto: { kind: 'dist-file', require: ['robots.txt'], forbidRegex: 'wp-content' } },
  { id: 'T-5', title: 'no raw public image paths in source', class: 'images-media', severity: 'high', auto: { kind: 'repo-forbid', regex: 'src="/images/', dir: 'src' } },
  { id: 'T-6', title: 'external tool exit code', class: 'build-hygiene', severity: 'high', auto: { kind: 'gate', cmd: 'node -e "process.exit(Number(process.env.PREDNS_GATE_EXIT||0))"' } },
  { id: 'T-7', title: 'manual: forms test-submitted', class: 'forms', severity: 'blocker', manual: { step: 'Submit every form live and confirm delivery' } },
  { id: 'T-8', title: 'unknown kind must error', class: 'process', severity: 'high', auto: { kind: 'does-not-exist' } },
  { id: 'T-10', title: 'auto plus manual both required', class: 'forms', severity: 'high', auto: { kind: 'dist-forbid', regex: 'zzznever' }, manual: { step: 'also confirm by hand', evidence: 'note' } },
  { id: 'T-11', title: 'covered by T-6 plus manual', class: 'forms', severity: 'high', coveredBy: 'T-6', manual: { step: 'x', evidence: 'y' } },
  { id: 'T-9', title: 'cms only', class: 'cms-sanity', severity: 'high', appliesTo: 'cms-sites', manual: { step: 'x' } },
];
const reg = path.join(tmp, 'registry.json'); fs.writeFileSync(reg, JSON.stringify(registry));
const run = (site, extra = [], env = {}) => { const r = cp.spawnSync('node', [RUN, '--site', site, '--registry', reg, ...extra], { encoding: 'utf8', env: { ...process.env, ...env } }); const rep = path.join(site, 'inventory', 'predns', 'predns-report.json'); return { code: r.status, out: r.stdout + r.stderr, rep: fs.existsSync(rep) ? JSON.parse(fs.readFileSync(rep, 'utf8')) : null }; };
const st = (rep, id) => rep.results.find((x) => x.id === id).status;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

const good = path.join(tmp, 'good'), bad = path.join(tmp, 'bad');
const page = (extra) => `<html><head><link rel="canonical" href="https://client.com/"></head><body><h1>Hello</h1>${extra || ''}</body></html>`;
mk(good, { 'dist/index.html': page(), 'dist/robots.txt': 'User-agent: *', 'src/a.astro': '<img src={img} />' });
mk(bad, { 'dist/index.html': '<html><body><a href="https://x.vercel.app/">x</a><p>Lorem Ipsum dolor</p></body></html>', 'dist/wp-content/u.jpg': 'x', 'src/a.astro': '<img src="/images/raw.jpg" />' });

let r = run(good);
ok(r.code === 1, 'clean site still blocked while manual T-7 is unsigned');
ok(st(r.rep, 'T-1') === 'PASS' && st(r.rep, 'T-2') === 'PASS' && st(r.rep, 'T-3') === 'PASS' && st(r.rep, 'T-4') === 'PASS' && st(r.rep, 'T-5') === 'PASS' && st(r.rep, 'T-6') === 'PASS', 'clean site passes every auto check');
ok(st(r.rep, 'T-7') === 'UNSIGNED', 'manual entry with no sign-off is UNSIGNED');
ok(st(r.rep, 'T-8') === 'ERROR', 'unknown check kind is ERROR, not a pass');
ok(st(r.rep, 'T-9') === 'N/A', 'cms-only entry is N/A without --cms');
r = run(good, ['--cms']); ok(st(r.rep, 'T-9') === 'UNSIGNED', 'cms-only entry applies with --cms');

r = run(bad);
for (const [id, what] of [['T-1', 'staging host'], ['T-2', 'missing canonical'], ['T-3', 'visible lorem ipsum'], ['T-4', 'wp-content file'], ['T-5', 'raw public image path']]) ok(st(r.rep, id) === 'FAIL', `planted defect caught: ${what}`);
r = run(good, [], { PREDNS_GATE_EXIT: '3' }); ok(st(r.rep, 'T-6') === 'FAIL', 'gate kind fails on non-zero exit');

r = run(good); ok(st(r.rep, 'T-10') === 'UNSIGNED' && st(r.rep, 'T-11') === 'UNSIGNED', 'entry with auto/covered AND manual stays UNSIGNED until signed');
fs.writeFileSync(path.join(good, 'predns-signoff.json'), JSON.stringify({ 'T-7': { status: 'ok', by: 'Eli', date: '2026-11-13' }, 'T-8': { status: 'waived' }, 'T-10': { status: 'ok', by: 'Eli', date: 'd' }, 'T-11': { status: 'ok', by: 'Eli', date: 'd' } }));
r = run(good); ok(st(r.rep, 'T-7') === 'SIGNED', 'signed manual entry clears'); ok(st(r.rep, 'T-10') === 'PASS' && st(r.rep, 'T-11') === 'PASS', 'auto/covered + signed manual passes');
ok(st(r.rep, 'T-8') === 'WAIVED' && /NO REASON GIVEN/.test(r.rep.results.find((x) => x.id === 'T-8').detail), 'waiver without a reason is flagged in the report');
fs.writeFileSync(path.join(good, 'predns-signoff.json'), JSON.stringify({ 'T-7': { status: 'ok' }, 'T-8': { status: 'waived', by: 'Eli', date: 'd', note: 'n' } }));
r = run(good); ok(st(r.rep, 'T-7') === 'UNSIGNED', 'sign-off without who/date does not count');
ok(r.code === 0 || r.code === 1, 'runner exits cleanly');
ok(r.rep && r.rep.distHash && r.rep.gitSha !== undefined, 'report records dist hash and git sha');

fs.rmSync(tmp, { recursive: true, force: true });
console.log(fails ? `\n${fails} self-test failure(s)` : '\nall self-tests passed'); process.exit(fails ? 1 : 0);

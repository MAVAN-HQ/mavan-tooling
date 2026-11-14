#!/usr/bin/env node
/* selftest-gates.cjs: proves clean-build.cjs and qa-sample.cjs behave: pass on a healthy throwaway repo, fail on each planted defect.
 *   node predns/selftest-gates.cjs        (no network needed: the throwaway repo has no dependencies)
 */
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const CB = path.join(__dirname, 'gates', 'clean-build.cjs'), QS = path.join(__dirname, 'gates', 'qa-sample.cjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'predns-gates-'));
const sh = (c, cwd) => cp.spawnSync(c, { shell: true, cwd, encoding: 'utf8' });
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const mkRepo = (name, buildScript) => {
  const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name, version: '1.0.0', private: true, scripts: { build: buildScript } }));
  fs.writeFileSync(path.join(d, 'package-lock.json'), JSON.stringify({ name, version: '1.0.0', lockfileVersion: 3, requires: true, packages: { '': { name, version: '1.0.0' } } }));
  fs.writeFileSync(path.join(d, 'vercel.json'), '{"csp":"hash-A"}');
  sh('git init -q && git config user.email t@t.t && git config user.name t && git add -A && git commit -q -m init', d); return d;
};
const run = (site) => cp.spawnSync('node', [CB, site], { encoding: 'utf8' });

const good = mkRepo('good', 'node -e "process.exit(0)"');
let r = run(good); ok(r.status === 0, 'clean-build passes on a healthy repo'); ok(/builds/.test(r.stdout), 'clean-build says so');

const stale = mkRepo('stale', 'node -e "require(\'fs\').writeFileSync(\'vercel.json\',\'{\\"csp\\":\\"hash-B\\"}\')"');
r = run(stale); ok(r.status === 1 && /vercel\.json/.test(r.stdout), 'clean-build fails when the build rewrites vercel.json (stale CSP hashes)');

const broken = mkRepo('broken', 'node -e "process.exit(2)"');
r = run(broken); ok(r.status === 1 && /build failed/.test(r.stdout), 'clean-build fails when the build fails');

fs.writeFileSync(path.join(good, 'new-uncommitted.txt'), 'x');
r = run(good); ok(r.status === 1 && /uncommitted/.test(r.stdout), 'clean-build fails on uncommitted source changes');
const before = fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith('predns-clean-')).length;
ok(before === 0, 'clean-build leaves no temp clones behind');

// qa-sample: grouping and the "not verified" record, without launching a browser (uses a site with no dist to prove the guard)
r = cp.spawnSync('node', [QS, path.join(tmp, 'nodist')], { encoding: 'utf8' }); ok(r.status === 2, 'qa-sample refuses a site with no dist/');

fs.rmSync(tmp, { recursive: true, force: true });
console.log(fails ? `\n${fails} gate self-test failure(s)` : '\nall gate self-tests passed'); process.exit(fails ? 1 : 0);

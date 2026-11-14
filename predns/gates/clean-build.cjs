#!/usr/bin/env node
/* clean-build.cjs: does the COMMITTED code build from a clean checkout, and are the committed CSP hashes still right?
 *   node clean-build.cjs <siteDir>
 * Never touches the working tree: it clones HEAD into a temp dir, runs `npm ci` and `npm run build` there, then checks that
 * the build did not change vercel.json (the postbuild step regenerates the CSP script hashes; a diff means the committed
 * hashes were stale and inline scripts would be blocked in production).
 * Fails (exit 1) if: the working tree has uncommitted source changes (the clean build tests only what is committed, so the
 * audited dist could differ from what ships), the install or build fails, or vercel.json changed. Exit 2 = could not run.
 * Slow (minutes). The temp clone is always removed (cleanup happens BEFORE exit: process.exit() inside try/finally skips finally).
 */
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const site = path.resolve(process.argv[2] || '.');
const sh = (cmd, cwd) => cp.spawnSync(cmd, { shell: true, cwd, encoding: 'utf8', env: { ...process.env, CI: '1' }, maxBuffer: 1 << 26 });
const tail = (r, n) => ((r.stderr || '') + (r.stdout || '')).slice(-n);

function check() {
  const dirty = sh('git status --porcelain', site).stdout.split('\n').filter((l) => l.trim() && !/inventory\//.test(l) && !/predns-signoff\.json/.test(l) && !/^\?\? .*(\.scratch|node_modules)/.test(l));
  if (dirty.length) return { code: 1, msg: `uncommitted changes in ${path.basename(site)} (${dirty.length}): the clean build tests only committed code. Commit or stash first. e.g. ${dirty.slice(0, 3).join(' | ')}` };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'predns-clean-')); const dir = path.join(tmp, 'site');
  let res;
  try {
    let r = sh(`git -c core.longpaths=true clone -q --no-hardlinks "${site}" "${dir}"`, os.tmpdir());
    if (r.status !== 0) res = { code: 2, msg: 'clone failed: ' + tail(r, 300) };
    else if ((r = sh('npm ci --no-audit --no-fund', dir)).status !== 0) res = { code: 1, msg: 'npm ci failed on a clean checkout: ' + tail(r, 400) };
    else if ((r = sh('npm run build', dir)).status !== 0) res = { code: 1, msg: 'npm run build failed on a clean checkout: ' + tail(r, 600) };
    else if ((r = sh('git diff --stat -- vercel.json', dir)).stdout.trim()) res = { code: 1, msg: 'the build changed vercel.json (CSP script hashes were stale in the committed file): ' + r.stdout.trim() };
    else res = { code: 0, msg: 'clean checkout builds; vercel.json unchanged' };
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* best effort */ } }
  return res;
}
const out = check(); console.log(out.msg); process.exit(out.code);

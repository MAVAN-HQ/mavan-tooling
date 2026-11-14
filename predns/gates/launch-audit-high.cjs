#!/usr/bin/env node
/* launch-audit-high.cjs: scripts/diff/launch-audit.mjs only prints; it never fails. This wrapper runs it in the site
 * repo and exits 1 if the audit reports any HIGH finding, so it can act as a gate.   node launch-audit-high.cjs <siteDir> */
const cp = require('child_process'), fs = require('fs'), path = require('path');
const site = path.resolve(process.argv[2] || '.');
const script = path.join(site, 'scripts', 'diff', 'launch-audit.mjs');
if (!fs.existsSync(script)) { console.error('site has no scripts/diff/launch-audit.mjs: copy it from newera-new'); process.exit(2); }
const r = cp.spawnSync('node', [script], { cwd: site, encoding: 'utf8' });
if (r.status !== 0) { console.error((r.stdout || '') + (r.stderr || '')); process.exit(2); }
const j = path.join(site, 'inventory', 'LAUNCH-AUDIT.json');
if (!fs.existsSync(j)) { console.error('launch-audit wrote no LAUNCH-AUDIT.json'); process.exit(2); }
const high = JSON.parse(fs.readFileSync(j, 'utf8')).findings.filter((f) => f.sev === 'HIGH');
if (high.length) { console.log(high.map((f) => `[${f.area}] ${f.msg}`).join(' | ')); process.exit(1); }
console.log('launch audit: no HIGH findings');

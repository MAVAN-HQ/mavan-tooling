// psi-one.mjs: one PageSpeed run with the detail needed to fix it: what the LCP element is, the slowest requests, the biggest opportunities. Ported from HEKA's tools/psi-one.mjs.
//   node site-tools/psi-one.mjs <url> [--strategy=mobile] [--until-slow]
//   --until-slow  keep re-running (up to 14 times) until a run scores under 88, so a slow run can be inspected
// Reads the API key from the file named in PSI_KEY_FILE (default ~/.claude/.pagespeed-key). The key is never printed. Needs the network.
// The raw result is saved to <tmp>/psi-one.json. Exit 0 when a result was read, 1 when the API gave none, 2 for a missing key or URL.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { parseArgs } = require('./lib/site.cjs');

const args = parseArgs(process.argv.slice(2));
const url = args._.find((a) => /^https?:\/\//.test(a));
if (!url) { console.error('psi-one: pass the page URL, e.g. node psi-one.mjs https://my-site.vercel.app/about/'); process.exit(2); }
const strategy = args.strategy ?? 'mobile';
const keyFile = process.env.PSI_KEY_FILE || path.join(os.homedir(), '.claude', '.pagespeed-key');
if (!fs.existsSync(keyFile)) { console.error(`psi-one: no API key file at ${keyFile} (set PSI_KEY_FILE, or put the key in ~/.claude/.pagespeed-key)`); process.exit(2); }
const key = fs.readFileSync(keyFile, 'utf8').trim();
if (!key) { console.error(`psi-one: the key file ${keyFile} is empty`); process.exit(2); }
const ownHost = new URL(url).host;
let j; const slowOnly = !!args['until-slow'];
for (let i = 0; i < 14; i++) {
  const r = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&strategy=${strategy}&category=performance&key=${key}`);
  j = await r.json();
  if (j.lighthouseResult) { const sc = Math.round(j.lighthouseResult.categories.performance.score * 100); if (!slowOnly || sc < 88) break; console.log('run ' + (i + 1) + ': ' + sc + ' (fast), trying again'); }
  console.log('waiting (' + (j.error?.code ?? '?') + ')...'); await new Promise((z) => setTimeout(z, 20000));
}
if (!j?.lighthouseResult) { console.log(JSON.stringify(j ?? {}).replace(key, '***').slice(0, 300)); process.exitCode = 1; process.exit(1); }
fs.writeFileSync(path.join(os.tmpdir(), 'psi-one.json'), JSON.stringify(j));
const a = j.lighthouseResult.audits;
console.log(`lab machine benchmark ${Math.round(j.lighthouseResult.environment?.benchmarkIndex ?? 0)} (low = slow test machine; judge by several runs, not one)`);
console.log(`score ${Math.round(j.lighthouseResult.categories.performance.score * 100)}  FCP ${a['first-contentful-paint'].displayValue}  LCP ${a['largest-contentful-paint'].displayValue}  TBT ${a['total-blocking-time'].displayValue}  CLS ${a['cumulative-layout-shift'].displayValue}  SI ${a['speed-index'].displayValue}`);
const le = a['largest-contentful-paint-element']?.details?.items;
console.log('LCP element:', JSON.stringify(a['largest-contentful-paint-element']?.details?.items ?? null).slice(0, 700));
for (const t of le?.[1]?.items ?? []) console.log('  LCP phase', t.phase, Math.round(t.timing) + 'ms');
const reqs = a['network-requests'].details.items.map((x) => ({ u: x.url.replace(/^https?:\/\/[^/]+/, '').slice(0, 80), host: new URL(x.url).host, start: Math.round(x.networkRequestTime), end: Math.round(x.networkEndTime), kb: Math.round(x.transferSize / 1024), pri: x.priority, type: x.resourceType, status: x.statusCode }));
console.log('slowest finishing requests:'); reqs.sort((x, y) => y.end - x.end).slice(0, 8).forEach((x) => console.log(`  ends ${x.end}ms (started ${x.start}) ${x.kb}KB ${x.pri} ${x.type} ${x.status} ${x.host === ownHost ? '' : x.host + ' '}${x.u}`));
console.log('biggest transfers:'); reqs.sort((x, y) => y.kb - x.kb).slice(0, 6).forEach((x) => console.log(`  ${x.kb}KB ${x.type} ${x.u}`));
console.log('opportunities:'); Object.values(a).filter((x) => x.details?.type === 'opportunity' && x.details.overallSavingsMs > 100).sort((x, y) => y.details.overallSavingsMs - x.details.overallSavingsMs).slice(0, 6).forEach((x) => console.log(`  ${Math.round(x.details.overallSavingsMs)}ms  ${x.title}`));

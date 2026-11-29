// psi-all.mjs: PageSpeed Insights (mobile by default) for every page of a deployed site. Ported from HEKA's tools/psi-all.mjs.
//   node site-tools/psi-all.mjs <https://deployed-url> [--site <repo dir>] [--runs=2] [--strategy=mobile] [--workers=4] [--only=home,about]
// The page list comes from the site's dist/ (one URL per built index.html), joined onto the deployed URL. The URL is required unless the astro `site:` is set.
// Reads the API key from the file named in PSI_KEY_FILE (default ~/.claude/.pagespeed-key). The key is never printed. Needs the network.
// Lab scores swing between runs, so each page is run --runs times and the WORST is what is reported (a page only counts as 90+ if every run is).
// Prints one line per page and a summary of the pages under 90 with their slowest metrics. Raw results are written to <tmp>/psi-all.json.
// Exit 0 when every page measured is 90+, 1 when any is under 90 or could not be measured, 2 for a missing key, URL or dist.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { parseArgs, siteAndDist, readSiteUrl, listPages } = require('./lib/site.cjs');

const args = parseArgs(process.argv.slice(2), ['site']);
const { site, dist } = siteAndDist(args);
const base = (args._.find((a) => /^https?:\/\//.test(a)) || readSiteUrl(site) || '').replace(/\/+$/, '');
if (!base) { console.error('psi-all: pass the deployed URL, e.g. node psi-all.mjs https://my-site.vercel.app'); process.exit(2); }
const keyFile = process.env.PSI_KEY_FILE || path.join(os.homedir(), '.claude', '.pagespeed-key');
if (!fs.existsSync(keyFile)) { console.error(`psi-all: no API key file at ${keyFile} (set PSI_KEY_FILE, or put the key in ~/.claude/.pagespeed-key)`); process.exit(2); }
const key = fs.readFileSync(keyFile, 'utf8').trim();
if (!key) { console.error(`psi-all: the key file ${keyFile} is empty`); process.exit(2); }
const runs = +(args.runs ?? 2); const strategy = args.strategy ?? 'mobile'; const workers = +(args.workers ?? 4);

let urls = [...listPages(dist).keys()].filter((u) => u !== '/404/').map((u) => base + u);
if (args.only) {
  const only = String(args.only).split(',');
  urls = urls.filter((u) => only.some((o) => u.endsWith('/' + o + '/') || (o === 'home' && u === base + '/')));
}
if (!urls.length) { console.error('psi-all: no pages to measure'); process.exit(2); }

async function psi(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&strategy=${strategy}&category=performance&key=${key}`);
      if (!r.ok) { await new Promise((z) => setTimeout(z, 3000)); continue; }
      const j = await r.json(); const a = j.lighthouseResult.audits;
      return {
        bench: Math.round(j.lighthouseResult.environment?.benchmarkIndex ?? 0), score: Math.round(j.lighthouseResult.categories.performance.score * 100),
        lcp: a['largest-contentful-paint'].numericValue, tbt: a['total-blocking-time'].numericValue, cls: a['cumulative-layout-shift'].numericValue,
        fcp: a['first-contentful-paint'].numericValue, si: a['speed-index'].numericValue,
        lcpEl: a['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node?.snippet?.slice(0, 90) ?? '',
      };
    } catch { await new Promise((z) => setTimeout(z, 3000)); }
  }
  return null;
}
const results = []; let next = 0;
async function worker() {
  while (next < urls.length) {
    const url = urls[next++]; const rs = [];
    for (let i = 0; i < runs; i++) { const r = await psi(url); if (r) rs.push(r); }
    if (!rs.length) { results.push({ url, score: null }); console.log('FAIL ' + url); continue; }
    const worst = rs.reduce((a, b) => (a.score <= b.score ? a : b));
    results.push({ url, ...worst, all: rs.map((r) => r.score) });
    console.log(`${String(worst.score).padStart(3)}  ${rs.map((r) => r.score).join('/')}  lab-cpu ${rs.map((r) => r.bench).join('/')}  LCP ${(worst.lcp / 1000).toFixed(1)}s TBT ${Math.round(worst.tbt)}ms CLS ${worst.cls.toFixed(3)}  ${url.replace(base, '') || '/'}`);
  }
}
await Promise.all(Array.from({ length: workers }, worker));
const ok = results.filter((r) => r.score != null).sort((a, b) => a.score - b.score);
const under = ok.filter((r) => r.score < 90); const failed = results.length - ok.length;
console.log(`\n${ok.length} pages measured (${strategy}, worst of ${runs}): ${under.length} under 90, ${failed} could not be measured, lowest ${ok[0]?.score}, median ${ok[Math.floor(ok.length / 2)]?.score}`);
for (const r of under) console.log(`  ${r.score}  ${r.url.replace(base, '') || '/'}  LCP ${(r.lcp / 1000).toFixed(1)}s (${r.lcpEl})  TBT ${Math.round(r.tbt)}ms  CLS ${r.cls.toFixed(3)}`);
fs.writeFileSync(path.join(os.tmpdir(), 'psi-all.json'), JSON.stringify(results, null, 1));
process.exitCode = under.length || failed ? 1 : 0; // not process.exit(): let fetch's sockets close first

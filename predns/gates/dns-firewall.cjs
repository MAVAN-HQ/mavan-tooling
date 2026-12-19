#!/usr/bin/env node
/* dns-firewall.cjs (MyWellness DNS day 2026-12-11): before the switch, find out whether the apex A record belongs to a
 * website firewall. GoDaddy Website Security (Sucuri) owns the `@` A record while its firewall is on: the DNS editor
 * refuses to edit or delete it with "Record could not be added" and no reason. It took most of an hour on DNS day.
 * Resolves the production host (astro.config `site:`) through a public resolver and fails if the apex A is in a known
 * firewall range, with the step to take. DNS lookups only: no request to the site.
 *   node dns-firewall.cjs <site> [--host example.com] [--ip 1.2.3.4 (test)]    exit 1 = firewall in front: switch it off first
 */
const fs = require('fs'), path = require('path'), dns = require('dns');
const argv = process.argv.slice(2); const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const site = path.resolve(argv[0] && !argv[0].startsWith('--') ? argv[0] : '.');
let host = opt('host'); if (!host) { const f = ['astro.config.mjs', 'astro.config.js', 'astro.config.ts'].map((x) => path.join(site, x)).find(fs.existsSync); const m = f && fs.readFileSync(f, 'utf8').match(/site:\s*['"]https?:\/\/([^'"/]+)/); host = m && m[1].replace(/^www\./, ''); }
// parity builds set `site: SITE.orig` (a variable): read the production origin from _tools/site.cjs (NewEra 2026-12-19)
if (!host) { const sc = path.join(site, '_tools', 'site.cjs'); if (fs.existsSync(sc)) { try { const o = require(sc).orig; const mm = typeof o === 'string' && o.match(/^https?:\/\/([^/]+)/); host = mm && mm[1].replace(/^www\./, ''); } catch {} } }
if (!host && !opt('ip')) { console.log('dns-firewall: no production host (astro.config site:, _tools/site.cjs orig, or --host)'); process.exit(2); }
// Sucuri / GoDaddy Website Security edge ranges (published by Sucuri), as [network, prefix]
const RANGES = [['192.124.249.0', 24], ['192.161.0.0', 24], ['192.88.134.0', 23], ['185.93.228.0', 22], ['66.248.200.0', 22], ['208.109.0.0', 22], ['2a02:fe80::', 29]].filter(([n]) => !n.includes(':'));
const n32 = (ip) => ip.split('.').reduce((a, b) => (a << 8) + +b, 0) >>> 0;
const inRange = (ip) => RANGES.find(([net, p]) => ((n32(ip) ^ n32(net)) >>> (32 - p)) === 0);
(async () => {
  let ips = opt('ip') ? [opt('ip')] : [];
  if (!ips.length) { const r = new dns.promises.Resolver(); r.setServers(['8.8.8.8', '1.1.1.1']); try { ips = await r.resolve4(host); } catch (e) { console.log(`dns-firewall: ${host}: ${e.code}`); process.exit(2); } }
  const hit = ips.filter(inRange);
  if (hit.length) { console.log(`FAIL ${host || 'host'} A ${hit.join(', ')} is a Sucuri / GoDaddy Website Security firewall address. The registrar's DNS editor will refuse to change @ until the firewall is switched off: in GoDaddy open Website Security > Firewall for the domain and switch it off (do not cancel the plan); @ then moves to the origin IP, which is your rollback value. Do this before DNS day.`); process.exit(1); }
  console.log(`dns-firewall: ${host || ''} A ${ips.join(', ')}: no website firewall in front`); process.exit(0);
})();

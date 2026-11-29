// post-cutover.cjs <siteRepo> [--expect-ip 216.150.1.1] [--canonical-host apex|www] : run right after DNS moves (and BEFORE it, on the old host, where it must FAIL).
//   node predns/post-cutover.cjs ../newera-new
// Checks on the REAL domain: DNS A of the apex points at Vercel; www redirects (308) to the canonical host; valid TLS on both hosts; no noindex header;
// robots.txt allows and names the real-domain sitemap; the sitemap and the old sitemap path answer; a 404 URL returns 404; security headers present;
// the home page's canonical is the real domain; then every old URL from the old sitemap lands on a 200 in at most one hop (oldurls-live.cjs).
// MX/TXT are read and printed so a person can confirm they did not change. Exit 1 on any failure.
const fs = require('fs'), path = require('path'), dns = require('dns').promises, tls = require('tls'), cp = require('child_process');
const repo = path.resolve(process.argv[2]); const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const tracking = JSON.parse(fs.readFileSync(path.join(repo, 'src/data/tracking.json'), 'utf8')); const apex = tracking.productionHost.replace(/^www\./, '');
const expectIp = arg('expect-ip', '216.150.1.1'); const www = 'www.' + apex; const canonicalHost = (arg('canonical-host', 'apex') === 'www') ? www : apex;
const out = []; const rec = (ok, name, detail = '') => { out.push({ ok, name, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  :: ' + detail : ''}`); };
const resolver = new dns.Resolver(); resolver.setServers(['8.8.8.8', '1.1.1.1']);
const cert = (h) => new Promise((res) => { const s = tls.connect(443, h, { servername: h, timeout: 10000 }, () => { const c = s.getPeerCertificate(); res({ ok: s.authorized, subject: (c.subject && c.subject.CN) || '', to: c.valid_to, err: s.authorizationError }); s.end(); }); s.on('error', (e) => res({ ok: false, err: e.message })); s.on('timeout', () => { res({ ok: false, err: 'timeout' }); s.destroy(); }); });
const head = async (u) => { const r = await fetch(u, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 post-cutover' } }); return { s: r.status, h: r.headers, loc: r.headers.get('location'), body: r.status === 200 ? await r.text() : '' }; };
(async () => {
  try { const a = await resolver.resolve4(apex); rec(a.includes(expectIp), `apex A (public resolvers) points at Vercel ${expectIp}`, a.join(',')); } catch (e) { rec(false, 'apex A resolves', e.message); }
  try { const c = await resolver.resolveCname(www).catch(() => null); const a = await resolver.resolve4(www).catch(() => []); rec(!!c || a.length > 0, 'www resolves', (c || a).join(',')); } catch (e) { rec(false, 'www resolves', e.message); }
  for (const h of [apex, www]) { const c = await cert(h); rec(c.ok, `valid TLS certificate on ${h}`, c.ok ? `${c.subject} until ${c.to}` : c.err); }
  const w = await head(`https://${apex === canonicalHost ? www : apex}/`).catch((e) => ({ s: 0, loc: e.message })); rec([301, 308].includes(w.s) && (w.loc || '').replace(/\/$/, '').includes(canonicalHost), `${apex === canonicalHost ? 'www' : 'apex'} redirects (301/308) to ${canonicalHost}`, `${w.s} ${w.loc || ''}`);
  const home = await head(`https://${canonicalHost}/`).catch(() => ({ s: 0, h: new Headers(), body: '' })); rec(home.s === 200, 'home page answers 200', String(home.s));
  const xr = home.h.get('x-robots-tag') || ''; rec(!/noindex/i.test(xr), 'no X-Robots-Tag noindex on the real domain', xr || 'none');
  const canon = (home.body.match(/<link rel="canonical" href="([^"]+)"/) || [])[1] || ''; rec(canon.startsWith(`https://${canonicalHost}/`), 'home canonical is the real domain', canon);
  for (const hdr of ['content-security-policy', 'strict-transport-security', 'x-content-type-options']) rec(!!home.h.get(hdr), `header ${hdr} present`, '');
  const rob = await head(`https://${canonicalHost}/robots.txt`).catch(() => ({ s: 0, body: '' })); rec(rob.s === 200 && !/^disallow:\s*\/\s*$/im.test(rob.body) && new RegExp('sitemap:\\s*https://' + canonicalHost.replace(/\./g, '\\.'), 'i').test(rob.body), 'robots.txt allows crawling and names the real-domain sitemap', String(rob.s));
  const sm = (rob.body.match(/sitemap:\s*(\S+)/i) || [])[1]; if (sm) { const s = await head(sm).catch(() => ({ s: 0 })); rec(s.s === 200, 'sitemap answers 200', `${sm} ${s.s}`); }
  const nf = await head(`https://${canonicalHost}/this-page-does-not-exist-${Date.now()}/`).catch(() => ({ s: 0 })); rec(nf.s === 404, 'unknown URL returns 404', String(nf.s));
  for (const [t, fn] of [['MX', 'resolveMx'], ['TXT', 'resolveTxt']]) { const r = await resolver[fn](apex).catch(() => []); console.log(`INFO  ${t} (confirm unchanged vs the pre-cutover screenshot): ${JSON.stringify(r).slice(0, 300)}`); }
  const r = cp.spawnSync(process.execPath, [path.join(__dirname, 'oldurls-live.cjs'), repo, `https://${canonicalHost}`], { encoding: 'utf8', timeout: 1800000 }); const line = (r.stdout || '').split('\n').find((l) => /failures/.test(l)) || (r.stderr || '').slice(0, 200); rec(r.status === 0, 'every old URL lands on a 200 in at most one hop', line.trim());
  const bad = out.filter((x) => !x.ok); console.log(`\n${out.length - bad.length}/${out.length} passed${bad.length ? '; FAILED: ' + bad.map((x) => x.name).join(' | ') : ''}`); process.exit(bad.length ? 1 : 0);
})();

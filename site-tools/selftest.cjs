// selftest.cjs: proves every site tool can FAIL, not just pass. Run it before trusting a change to anything in site-tools/.
//   node site-tools/selftest.cjs
// Builds a tiny fixture site in the OS temp folder (three pages, a sitemap, an astro.config.mjs), runs each tool against the clean fixture
// (must exit 0) and against a deliberately broken copy (must exit 1, and say the right thing). Playwright-based checks are skipped, and counted
// as skipped, if Playwright cannot be found. The PageSpeed tools need the network, so only their refusal to run without a key is tested.
// Exit 0 only if nothing failed.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const resolve = require('./lib/resolve.cjs');

const T = (f) => path.join(__dirname, f);
let pass = 0, fail = 0, skip = 0;
const check = (ok, name, detail) => { if (ok) { pass++; console.log('PASS  ' + name); } else { fail++; console.log('FAIL  ' + name + (detail ? '\n        ' + String(detail).split('\n').slice(0, 6).join('\n        ') : '')); } };
const skipped = (name, why) => { skip++; console.log('SKIP  ' + name + ' (' + why + ')'); };

function run(script, args, env = {}) {
  return new Promise((res) => {
    const p = spawn(process.execPath, [T(script), ...args], { env: { ...process.env, ...env }, cwd: os.tmpdir() });
    let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
    const timer = setTimeout(() => { p.kill(); }, 180000);
    p.on('close', (code) => { clearTimeout(timer); res({ code, out }); });
  });
}

const ORIGIN = 'https://example-clinic.test';
const DESC = 'A plain description for the fixture page that is comfortably longer than seventy characters and shorter than one sixty.';
function page({ title, h1 = true, body = '', head = '' }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta name="description" content="${DESC}">${head}<style>body{color:#222}</style></head>` +
    `<body><header><a href="/">Home</a> <a href="/about/">About</a> <a href="/contact/">Contact</a></header><main>${h1 ? `<h1>${title}</h1>` : ''}` +
    `<p>${'Plenty of real words so the text to markup ratio is healthy. '.repeat(12)}</p>${body}</main></body></html>`;
}
function fixture(name, over = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'site-tools-' + name + '-'));
  const dist = path.join(root, 'dist');
  const w = (rel, s) => { const f = path.join(dist, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
  fs.writeFileSync(path.join(root, 'astro.config.mjs'), `export default { site: "${ORIGIN}" };\n`);
  w('index.html', page({ title: 'Fixture home page title one', ...(over.home || {}) }));
  w('about/index.html', page({ title: 'Fixture about page title two', ...(over.about || {}) }));
  w('contact/index.html', page({ title: 'Fixture contact page title three', ...(over.contact || {}) }));
  w('sitemap-index.xml', `<?xml version="1.0"?><sitemapindex><sitemap><loc>${ORIGIN}/sitemap-0.xml</loc></sitemap></sitemapindex>`);
  w('sitemap-0.xml', `<?xml version="1.0"?><urlset>${['/', '/about/', '/contact/'].map((u) => `<url><loc>${ORIGIN}${u}</loc></url>`).join('')}</urlset>`);
  return { root, dist };
}
const rm = (d) => { try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* ignore */ } };

(async () => {
  const made = [];
  const fx = (n, o) => { const f = fixture(n, o); made.push(f.root); return f; };

  // ---- lib/resolve.cjs
  try { check(!!resolve.cheerio(path.join(os.tmpdir(), 'no-such-site')), 'resolve: finds cheerio through the fallback chain'); } catch (e) { skipped('resolve: finds cheerio', e.message.split('\n')[0]); }
  try { resolve.load('definitely-not-a-real-package-xyz', os.tmpdir()); check(false, 'resolve: a missing package throws'); }
  catch (e) { check(e.code === 'SITE_TOOLS_MODULE_MISSING' && /site repo/.test(e.message) && /migration-tools/.test(e.message), 'resolve: a missing package names every place it looked', e.message); }

  // ---- no dist/ -> exit 2 for every tool that reads one
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'site-tools-empty-')); made.push(empty);
  for (const [t, extra] of [['seo-check.mjs', []], ['check-links.mjs', []], ['live-compare.mjs', ['http://127.0.0.1:1']]]) {
    const r = await run(t, ['--site', empty, ...extra]);
    check(r.code === 2 && /no dist/i.test(r.out), `${t}: exits 2 with a clear message when dist/ is missing`, r.out);
  }

  // ---- seo-check
  const clean = fx('clean');
  let r = await run('seo-check.mjs', ['--site', clean.root, '--strict']);
  check(r.code === 0 && /3 built pages, 3 in the sitemap/.test(r.out), 'seo-check: clean fixture exits 0 under --strict', r.out);
  const seoBad = fx('seo-bad', { about: { h1: false, body: '<img src="/x.png">' } });
  r = await run('seo-check.mjs', ['--site', seoBad.root, '--strict']);
  check(r.code === 1 && /FLAG pages without exactly one H1 \(1\)/.test(r.out) && /FLAG images with no alt attribute \(1\)/.test(r.out), 'seo-check: a page with no H1 and an image with no alt exits 1 under --strict', r.out);
  r = await run('seo-check.mjs', ['--site', seoBad.root]);
  check(r.code === 0 && /FLAG/.test(r.out), 'seo-check: the same site without --strict reports but exits 0', r.out);
  const seoDup = fx('seo-dup', { about: { title: 'Fixture home page title one' } });
  r = await run('seo-check.mjs', ['--site', seoDup.root, '--strict']);
  check(r.code === 1 && /FLAG duplicate titles/.test(r.out), 'seo-check: duplicate titles are flagged', r.out);
  const seoOrphan = fixture('seo-orphan'); made.push(seoOrphan.root);
  fs.writeFileSync(path.join(seoOrphan.dist, 'sitemap-0.xml'), `<urlset>${['/', '/about/', '/contact/', '/lonely/'].map((u) => `<url><loc>${ORIGIN}${u}</loc></url>`).join('')}</urlset>`);
  r = await run('seo-check.mjs', ['--site', seoOrphan.root, '--strict']);
  check(r.code === 1 && /FLAG sitemap pages nothing links to \(orphans\) \(1\)\s+\/lonely\//.test(r.out), 'seo-check: a sitemap page nothing links to is flagged as an orphan', r.out);

  // ---- check-links
  r = await run('check-links.mjs', ['--site', clean.root]);
  check(r.code === 0 && /0 problem/.test(r.out), 'check-links: clean fixture exits 0', r.out);
  const lnkBroken = fx('lnk-broken', { home: { body: '<a href="/nope/">dead</a><img src="/img/missing.webp" srcset="/img/missing-2x.webp 2x" alt="x">' } });
  r = await run('check-links.mjs', ['--site', lnkBroken.root]);
  check(r.code === 1 && /BROKEN index\.html \/nope\//.test(r.out) && /BROKEN index\.html \/img\/missing-2x\.webp/.test(r.out), 'check-links: a dead link and a dead srcset entry exit 1', r.out);
  const lnkAbs = fx('lnk-abs', { home: { body: `<a href="${ORIGIN}/about/">own domain</a><a href="https://other-preview.vercel.app/x/">preview</a>` } });
  r = await run('check-links.mjs', ['--site', lnkAbs.root]);
  check(r.code === 1 && (r.out.match(/ABSOLUTE OWN-DOMAIN LINK/g) || []).length === 2, 'check-links: an absolute own-domain link and a *.vercel.app link both exit 1', r.out);
  const lnkShare = fx('lnk-share', { home: { body: `<a href="https://www.facebook.com/sharer.php?u=${ORIGIN}/about/">share</a>` } });
  r = await run('check-links.mjs', ['--site', lnkShare.root]);
  check(r.code === 0, 'check-links: a share-intent URL that carries the page URL as a query value is NOT flagged', r.out);

  // ---- live-compare against a local server
  const serve = (dist, mutate) => new Promise((res) => {
    const s = http.createServer((q, o) => {
      let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); let f = path.join(dist, p);
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
      if (!fs.existsSync(f)) { o.writeHead(404); return o.end('nf'); }
      let body = fs.readFileSync(f, 'utf8'); if (mutate) body = mutate(p, body);
      o.writeHead(200, { 'Content-Type': 'text/html' }); o.end(body);
    }).listen(0, '127.0.0.1', () => res(s));
  });
  let srv = await serve(clean.dist);
  r = await run('live-compare.mjs', [`http://127.0.0.1:${srv.address().port}`, '--site', clean.root]);
  check(r.code === 0 && /3 pages: 3 identical/.test(r.out), 'live-compare: a deploy identical to the build exits 0', r.out); srv.close();
  srv = await serve(clean.dist, (p, b) => (p === '/about/' ? b.replace('Plenty', 'Plenteous') : b));
  r = await run('live-compare.mjs', [`http://127.0.0.1:${srv.address().port}`, '--site', clean.root]);
  check(r.code === 1 && /2 identical to the local build, 1 differ/.test(r.out) && /\/about\//.test(r.out), 'live-compare: one changed page exits 1 and names it', r.out); srv.close();
  srv = await serve(path.join(clean.dist, 'about'));
  r = await run('live-compare.mjs', [`http://127.0.0.1:${srv.address().port}`, '--site', clean.root]);
  check(r.code === 1 && /HTTP 404/.test(r.out), 'live-compare: pages the deploy does not serve (404) exit 1', r.out); srv.close();
  r = await run('live-compare.mjs', ['http://127.0.0.1:1', '--site', clean.root]);
  check(r.code === 1 && /3 differ or failed/.test(r.out), 'live-compare: an unreachable deploy exits 1, not a crash', r.out);

  // ---- PageSpeed tools: refuse cleanly without a key, never print one
  const SECRET = 'SECRET-KEY-DO-NOT-PRINT-123';
  const keyFile = path.join(empty, 'key.txt'); fs.writeFileSync(keyFile, SECRET + '\n');
  r = await run('psi-all.mjs', ['https://x.test', '--site', clean.root], { PSI_KEY_FILE: path.join(empty, 'missing-key.txt') });
  check(r.code === 2 && /no API key file/.test(r.out), 'psi-all: no key file exits 2 with a clear message', r.out);
  r = await run('psi-one.mjs', ['https://x.test/'], { PSI_KEY_FILE: path.join(empty, 'missing-key.txt') });
  check(r.code === 2 && /no API key file/.test(r.out), 'psi-one: no key file exits 2 with a clear message', r.out);
  fs.writeFileSync(path.join(empty, 'blank.txt'), '\n');
  r = await run('psi-all.mjs', ['https://x.test', '--site', clean.root], { PSI_KEY_FILE: path.join(empty, 'blank.txt') });
  check(r.code === 2 && /empty/.test(r.out), 'psi-all: an empty key file exits 2', r.out);
  r = await run('psi-one.mjs', [], { PSI_KEY_FILE: keyFile });
  check(r.code === 2 && !r.out.includes(SECRET), 'psi-one: a missing URL exits 2 and the key is not printed', r.out);
  r = await run('psi-all.mjs', ['--site', empty], { PSI_KEY_FILE: keyFile });
  check(!r.out.includes(SECRET), 'psi-all: the key is not printed on a failed start', r.out);

  // ---- style-snapshot (needs Playwright)
  let havePw = true;
  try { resolve.playwright(clean.root); } catch (e) { havePw = false; skipped('style-snapshot (all)', e.message.split('\n')[0]); }
  if (havePw) {
    const formBody = '<form id="lead" action="/api/lead"><input name="name"><input type="email" name="email"><textarea name="message"></textarea><button type="submit">Send</button></form>' +
      '<script>document.getElementById("lead").addEventListener("submit",function(e){e.preventDefault();var d={};new FormData(e.target).forEach(function(v,k){d[k]=v});fetch("/api/lead",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(d)})})</script>';
    const snapA = fx('snap-a', { contact: { body: formBody } });
    const snapB = fx('snap-b', { contact: { body: formBody } });
    const snapC = fx('snap-c', { contact: { body: formBody }, about: { head: '<style>h1{color:#c00;margin-top:40px}</style>' } });
    const out = (n) => path.join(os.tmpdir(), `site-tools-snap-${process.pid}-${n}.json`);
    const form = ['--form', '#lead', '--form-path', '/contact/'];
    const sa = await run('style-snapshot.mjs', ['--site', snapA.root, out('a'), ...form]);
    check(sa.code === 0 && /6 page views/.test(sa.out) && /"posted":"email,message,name"/.test(sa.out), 'style-snapshot: snapshots 3 pages x 2 widths and records the form fields it posted', sa.out);
    const sb0 = await run('style-snapshot.mjs', [snapB.dist, out('b0')]);
    check(sb0.code === 0 && !/form:/.test(sb0.out), 'style-snapshot: form behaviour is off unless --form is given', sb0.out);
    const sb = await run('style-snapshot.mjs', ['--site', snapB.root, out('b'), ...form]);
    check(sb.code === 0, 'style-snapshot: a second snapshot of the same build runs', sb.out);
    const sc = await run('style-snapshot.mjs', ['--site', snapC.root, out('c'), ...form]);
    check(sc.code === 0, 'style-snapshot: a third snapshot (with a CSS change on /about/) runs', sc.out);
    r = await run('style-snapshot.mjs', ['compare', out('a'), out('b')]);
    check(r.code === 0 && /6 page views: 6 identical/.test(r.out), 'style-snapshot compare: two snapshots of the same build are identical (deterministic), exit 0', r.out);
    r = await run('style-snapshot.mjs', ['compare', out('a'), out('c')]);
    check(r.code === 1 && /\/about\/ (phone|desktop): \d+ of \d+ elements differ/.test(r.out) && !/\/contact\/ /.test(r.out.replace(/form behaviour/, '')), 'style-snapshot compare: a CSS change on one page exits 1 and names only that page', r.out);
    r = await run('style-snapshot.mjs', ['compare', out('a'), path.join(os.tmpdir(), 'no-such-snapshot.json')]);
    check(r.code === 2, 'style-snapshot compare: a missing file exits 2', r.out);
    for (const n of ['a', 'b', 'b0', 'c']) try { fs.unlinkSync(out(n)); } catch { /* ignore */ }
  }

  made.forEach(rm);
  console.log(`\n${pass} passed, ${fail} failed, ${skip} skipped`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

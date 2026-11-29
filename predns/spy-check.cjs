// spytest.cjs <site> <path> <width> [--toc|--jump] : scrolls a page in steps and checks the highlighted jump/TOC entry is the section actually being read; also clicks each entry and checks where its section lands.
const http = require('http'), fs = require('fs'), path = require('path'); const { createRequire } = require('module');
const { chromium } = createRequire('D:/Claude Code Projects/migration-tools/')('playwright');
const [site, p, w, kindArg] = process.argv.slice(2); const root = `D:/Claude Code Projects/${site}-new/dist`;
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
srv.listen(0, async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: +w, height: +w < 700 ? 800 : 900 }, isMobile: +w < 700, hasTouch: +w < 700 }); const pg = await ctx.newPage();
  await pg.goto(`http://127.0.0.1:${srv.address().port}${p}`, { waitUntil: 'load' }); await pg.addStyleTag({ content: '*{animation:none!important;transition:none!important;scroll-behavior:auto!important}[data-rv-el],.rv{opacity:1!important;transform:none!important}' });
  await pg.waitForTimeout(600);
  const res = await pg.evaluate(async (kind) => {
    const sel = kind === '--toc' ? '.ar-toc a[href^="#"]' : kind === '--jump' ? '.jump a[href^="#"]' : '.jump a[href^="#"], .ar-toc a[href^="#"]';
    const links = [...document.querySelectorAll(sel)].map((a) => ({ a, el: document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))) })).filter((x) => x.el);
    if (links.length < 2) return { skipped: 'no list (' + links.length + ')' };
    const bar = document.querySelector('.jump'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    // section bounds for ground truth: from this target's top to the next target's top (the last one runs to the end of its own section/block)
    const doc = (e) => e.getBoundingClientRect().top + scrollY; const tops = links.map((x) => doc(x.el)); const endOfLast = doc(links[links.length - 1].el) + links[links.length - 1].el.offsetHeight;
    const stuck = () => (bar && getComputedStyle(bar).position === 'sticky' ? Math.max(0, bar.getBoundingClientRect().bottom) : 0);
    const bad = []; let checked = 0; const maxY = document.documentElement.scrollHeight - innerHeight;
    for (let y = 0; y <= maxY; y += 120) {
      scrollTo(0, y); await sleep(110); const jumpMode = links[0].a.closest('.jump'); const lineVp = jumpMode ? (bar.getBoundingClientRect().top <= 2 ? bar.getBoundingClientRect().bottom : 90) + 100 : 150; const line = scrollY + lineVp;
      let truth = -1; if (jumpMode) { for (let i = 0; i < links.length; i++) { const r = links[i].el.getBoundingClientRect(); if (r.top <= lineVp && r.bottom > lineVp) truth = i; } } else { for (let i = 0; i < links.length; i++) if (tops[i] <= line) truth = i; const body = document.querySelector('.ar-toc').parentElement; if (body && body.getBoundingClientRect().bottom < lineVp) truth = -1; if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) truth = links.length - 1; }
      const cur = links.findIndex((x) => x.a.getAttribute('aria-current') === 'true' || x.a.classList.contains('is-current'));
      checked++; if (cur !== truth) bad.push({ y, expected: truth, got: cur });
    }
    // click each entry: the section must land just under the pinned bar (not hidden behind it) and the entry must be marked
    const clicks = [];
    for (let i = 0; i < links.length; i++) { scrollTo(0, 0); await sleep(120); links[i].a.click(); await sleep(900); const top = Math.round(links[i].el.getBoundingClientRect().top); const cur = links.findIndex((x) => x.a.getAttribute('aria-current') === 'true' || x.a.classList.contains('is-current')); clicks.push({ i, landsAt: top, pinned: Math.round(stuck()), marked: cur === i }); }
    return { items: links.length, checked, wrong: bad.length, firstWrong: bad.slice(0, 4), clicks: clicks.filter((c) => !c.marked || c.landsAt < c.pinned - 2 || c.landsAt > c.pinned + 140) };
  }, kindArg || '');
  console.log(`${p} @${w}`, JSON.stringify(res)); await b.close(); srv.close();
});

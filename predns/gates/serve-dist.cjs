// serve-dist.cjs: a tiny static server over a built dist/ for the browser gates (scroll-runaway, anchor-landing,
// popup-close), so they run at post-build with no staging URL and never touch a production host.
//   const { serve } = require('./serve-dist.cjs'); const s = await serve(distDir); ... s.base ... await s.close();
const http = require('http'), fs = require('fs'), path = require('path');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain' };
exports.serve = (dist) => new Promise((resolve) => {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = path.join(dist, p); if (!f.startsWith(path.resolve(dist))) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { const nf = path.join(dist, '404.html'); res.writeHead(404, { 'content-type': TYPES['.html'] }); return res.end(fs.existsSync(nf) ? fs.readFileSync(nf) : 'not found'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  srv.listen(0, '127.0.0.1', () => resolve({ base: `http://127.0.0.1:${srv.address().port}`, close: () => new Promise((r) => srv.close(r)) }));
});
// pages of a dist/ (route list), optionally filtered by their HTML
exports.pages = (dist, test) => { const out = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (!/^(_astro|node_modules|wp-content|media)$/.test(e.name)) walk(f); } else if (e.name === 'index.html') { const h = fs.readFileSync(f, 'utf8'); if (!test || test(h)) out.push('/' + path.relative(dist, d).replace(/\\/g, '/') + (d === dist ? '' : '/')); } } })(dist); return out.map((u) => u.replace(/^\/\/$/, '/')); };
// production hosts never get browser gates (Vercel's firewall challenges an office address after many loads; 2026-12-11)
exports.refuseProd = (base, site) => { const m = site && fs.existsSync(path.join(site, 'astro.config.mjs')) && fs.readFileSync(path.join(site, 'astro.config.mjs'), 'utf8').match(/site:\s*['"]https?:\/\/([^'"/]+)/); if (m && base && new URL(base).hostname.replace(/^www\./, '') === m[1].replace(/^www\./, '')) { console.error('refusing to run browser checks against the production host ' + m[1] + ': use the built dist (default) or staging'); process.exit(2); } };

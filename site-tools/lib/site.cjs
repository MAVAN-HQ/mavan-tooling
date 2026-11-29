// site.cjs: the bits every site tool shares: argument parsing, finding the site repo and its dist/, the site URL from astro.config.mjs,
// listing built pages, and reading the sitemap. No Heka (or any other site) specifics live here.
const fs = require('node:fs');
const path = require('node:path');

/** Parse `--name value`, `--name=value` and bare flags. Positional args go in `_`. */
function parseArgs(argv, valueFlags = []) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const name = (eq > 0 ? a.slice(2, eq) : a.slice(2));
      if (eq > 0) out[name] = a.slice(eq + 1);
      else if (valueFlags.includes(name)) out[name] = argv[++i];
      else out[name] = true;
    } else out._.push(a);
  }
  return out;
}

/** Resolve the site repo dir and its dist. Exits 2 with a clear message when dist/ is missing. */
function siteAndDist(args, need = true) {
  const site = path.resolve(args.site || process.cwd());
  const dist = path.join(site, 'dist');
  if (need && !fs.existsSync(dist)) {
    console.error(`site-tools: no dist/ in ${site}. Run \`npm run build\` first, or pass --site <repo dir>.`);
    process.exit(2);
  }
  return { site, dist };
}

/** `site:` from astro.config.{mjs,ts,js}, single or double quotes, no trailing slash. null if not found. */
function readSiteUrl(siteDir) {
  for (const f of ['astro.config.mjs', 'astro.config.ts', 'astro.config.js']) {
    const p = path.join(siteDir, f);
    if (!fs.existsSync(p)) continue;
    const m = /\bsite\s*:\s*(['"`])([^'"`]+)\1/.exec(fs.readFileSync(p, 'utf8'));
    if (m) return m[2].replace(/\/+$/, '');
  }
  return null;
}

/** Every built page as a route ("/", "/about/") -> absolute file path. Only index.html files, plus top-level 404.html as "/404/". */
function listPages(dist) {
  const pages = new Map();
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name === 'index.html') {
        const rel = path.relative(dist, path.dirname(p)).split(path.sep).join('/');
        pages.set('/' + (rel ? rel + '/' : ''), p);
      }
    }
  };
  walk(dist);
  if (fs.existsSync(path.join(dist, '404.html')) && !pages.has('/404/')) pages.set('/404/', path.join(dist, '404.html'));
  return pages;
}

/** URL paths listed in whichever sitemap files exist in dist (index files are followed one level). Returns { paths: string[], files: string[] }. */
function sitemapPaths(dist, siteUrl) {
  const names = ['sitemap-index.xml', 'sitemap_index.xml', 'sitemap-0.xml', 'page-sitemap.xml', 'sitemap.xml'];
  const seen = new Set(); const files = []; const locs = [];
  const read = (file) => {
    const base = path.basename(file);
    if (seen.has(base) || !fs.existsSync(file)) return;
    seen.add(base); files.push(base);
    const xml = fs.readFileSync(file, 'utf8');
    const found = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
    if (/<sitemapindex/i.test(xml)) {
      for (const u of found) {
        try { read(path.join(dist, path.basename(new URL(u).pathname))); } catch { /* ignore bad loc */ }
      }
    } else locs.push(...found);
  };
  for (const n of names) read(path.join(dist, n));
  const paths = [...new Set(locs.map((u) => {
    try { const x = new URL(u); return x.pathname; } catch { return u.replace(siteUrl || '', ''); }
  }).map((p) => (!p.endsWith('/') && !/\.[a-z0-9]+$/i.test(p) ? p + '/' : p)))];
  return { paths, files };
}

module.exports = { parseArgs, siteAndDist, readSiteUrl, listPages, sitemapPaths };

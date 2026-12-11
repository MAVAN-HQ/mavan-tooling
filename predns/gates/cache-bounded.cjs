#!/usr/bin/env node
/* cache-bounded.cjs (MyWellness 2026-12-11): a build cache must survive a fresh checkout and must not grow forever.
 * MyWellness's legacy-uploads keyed its cache on file mtime: Vercel clones the repo for every build, every mtime is new,
 * so 775 images were re-encoded on every deploy (40s builds became 3-4 min). It also never deleted an entry: 1.5 GB,
 * past Vercel's build-cache limit, so the cache was dropped on some builds and kept on others (43s, then 5 min).
 * Scans what the BUILD runs: astro.config.* and every local module it imports (recursively), plus scripts named in
 * package.json's "build"/"prebuild"/"postbuild":
 *   FAIL a cache key built from mtime/ctime;  FAIL a tool that writes under node_modules/.cache (or a cache dir) and never deletes there.
 *   node cache-bounded.cjs <site>      exit 1 on either
 */
const fs = require('fs'), path = require('path');
const site = path.resolve(process.argv[2] || '.');
const files = new Set();
const add = (f) => { if (!fs.existsSync(f) || files.has(f)) return; files.add(f); const src = fs.readFileSync(f, 'utf8'); for (const m of src.matchAll(/(?:import[^'"`]*from\s*|require\(\s*|import\(\s*)['"`](\.{1,2}\/[^'"`]+)['"`]/g)) { let p = path.resolve(path.dirname(f), m[1]); if (!path.extname(p)) for (const e of ['.mjs', '.js', '.cjs', '.ts']) if (fs.existsSync(p + e)) { p += e; break; } add(p); } };
for (const f of fs.readdirSync(site)) if (/^astro\.config\.(mjs|js|ts|cjs)$/.test(f)) add(path.join(site, f));
try { const pk = JSON.parse(fs.readFileSync(path.join(site, 'package.json'), 'utf8')).scripts || {}; for (const k of ['prebuild', 'build', 'postbuild']) for (const m of String(pk[k] || '').matchAll(/node\s+([^\s&|;]+\.(?:c|m)?js)/g)) add(path.resolve(site, m[1])); } catch {}
const bad = [];
for (const f of files) {
  if (/node_modules/.test(f)) continue;
  const src = fs.readFileSync(f, 'utf8'); const rel = path.relative(site, f).replace(/\\/g, '/');
  const code = src.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
  code.split('\n').forEach((l, i) => { if (/\b(mtimeMs|mtime|ctimeMs|ctime)\b/.test(l.replace(/\/(?:[^/\\\n]|\\.)+\/[gimsuy]*/g, '')) && /cache|key|hash/i.test(l)) bad.push(`${rel}:${i + 1} cache key from file time: ${l.trim().slice(0, 120)}`); });
  if (/node_modules[\\/]+\.cache|['"`]\.cache['"`]|cacheDir|cache\s*=\s*path\./.test(code) && /(writeFileSync|copyFileSync|toFile\(|createWriteStream)\(/.test(code) && !/(rmSync|unlinkSync|rm\(|unlink\(|rimraf)/.test(code)) bad.push(`${rel}: writes a build cache and never deletes from it (unbounded growth)`);
}
for (const b of bad) console.log('FAIL ' + b);
console.log(`cache-bounded: ${files.size} build files, ${bad.length} problem(s)`); process.exit(bad.length ? 1 : 0);

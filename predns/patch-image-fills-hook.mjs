// patch-image-fills-hook.mjs <post-build.mjs> <import-anchor-line> : wires scripts/sheet/image-fills.mjs into a site's post-build (idempotent, CRLF-safe).
//   node predns/patch-image-fills-hook.mjs ../newera-new/scripts/sheet/post-build.mjs "import { tidySchema } from './schema-local.mjs';"
import fs from 'node:fs';
const [f, anchorImport] = process.argv.slice(2);
const raw = fs.readFileSync(f, 'utf8'); const crlf = raw.includes('\r\n'); let t = raw.replace(/\r\n/g, '\n');
if (t.includes('applyImageFills')) { console.log('already patched ' + f); process.exit(0); }
const must = (s) => { if (!t.includes(s)) { console.error('MISSING anchor: ' + s.slice(0, 70)); process.exit(1); } };
must(anchorImport); t = t.replace(anchorImport, anchorImport + "\nimport { hasImageFills, applyImageFills } from './image-fills.mjs';");
const a2 = '\n  for (const file of files) {\n'; must(a2); t = t.replace(a2, '\n  const imageFillMisses = [];\n  for (const file of files) {\n');
const a3 = "      continue;\n    }\n    let html = fs.readFileSync(file, 'utf8');"; must(a3);
t = t.replace(a3, "      if (hasImageFills(pagePath)) { /* a frozen page is final except that live-site photos go into its still-open photo slots */ const $i = load(fs.readFileSync(file, 'utf8'), { decodeEntities: false }); if (applyImageFills($i, pagePath, imageFillMisses)) fs.writeFileSync(file, $i.html()); }\n" + a3);
const a4 = 'if (now !== was) fs.writeFileSync(file, now); }\n'; must(a4);
t = t.replace(a4, a4 + "    if (hasImageFills(pagePath)) { /* live-site photos for the photo slots that still hold a placeholder (src/data/live-image-fills.json) */ const $i = load(fs.readFileSync(file, 'utf8'), { decodeEntities: false }); if (applyImageFills($i, pagePath, imageFillMisses)) fs.writeFileSync(file, $i.html()); }\n");
const a5 = '\n  for (const p of rowsByPage.keys()) if (!files.some('; must(a5);
t = t.replace(a5, "\n  if (imageFillMisses.length) { const msg = '[image-fills] planned live-site photos with no open slot: ' + imageFillMisses.join(' | '); if (process.env.VERCEL) console.warn(msg); else throw new Error(msg); }" + a5);
fs.writeFileSync(f, crlf ? t.replace(/\n/g, '\r\n') : t); console.log('patched ' + f);

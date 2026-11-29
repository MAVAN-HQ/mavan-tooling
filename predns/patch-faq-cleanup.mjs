// patch-faq-cleanup.mjs <post-build.mjs> : makes the image-fills hook also run dropEmptyDuplicateFaqs on every page (CRLF-safe, idempotent)
import fs from 'node:fs';
const f = process.argv[2]; const raw = fs.readFileSync(f, 'utf8'); const crlf = raw.includes('\r\n'); let t = raw.replace(/\r\n/g, '\n');
if (t.includes('dropEmptyDuplicateFaqs')) { console.log('already patched'); process.exit(0); }
const must = (s) => { if (!t.includes(s)) { console.error('MISSING: ' + s.slice(0, 60)); process.exit(1); } };
const imp = "import { hasImageFills, applyImageFills } from './image-fills.mjs';"; must(imp); t = t.replace(imp, "import { hasImageFills, applyImageFills, dropEmptyDuplicateFaqs } from './image-fills.mjs';");
const frozenOld = "      if (hasImageFills(pagePath)) { /* a frozen page is final except that live-site photos go into its still-open photo slots */ const $i = load(fs.readFileSync(file, 'utf8'), { decodeEntities: false }); if (applyImageFills($i, pagePath, imageFillMisses)) fs.writeFileSync(file, $i.html()); }";
must(frozenOld);
t = t.replace(frozenOld, "      { /* a frozen page is final except that live-site photos go into its still-open photo slots and an empty duplicate FAQ item is dropped */ const $i = load(fs.readFileSync(file, 'utf8'), { decodeEntities: false }); const ch = (hasImageFills(pagePath) ? applyImageFills($i, pagePath, imageFillMisses) : 0) + dropEmptyDuplicateFaqs($i); if (ch) fs.writeFileSync(file, $i.html()); }");
const liveOld = "    if (hasImageFills(pagePath)) { /* live-site photos for the photo slots that still hold a placeholder (src/data/live-image-fills.json) */ const $i = load(fs.readFileSync(file, 'utf8'), { decodeEntities: false }); if (applyImageFills($i, pagePath, imageFillMisses)) fs.writeFileSync(file, $i.html()); }";
must(liveOld);
t = t.replace(liveOld, "    { /* live-site photos for the photo slots that still hold a placeholder (src/data/live-image-fills.json); an empty duplicate FAQ item is dropped */ const $i = load(fs.readFileSync(file, 'utf8'), { decodeEntities: false }); const ch = (hasImageFills(pagePath) ? applyImageFills($i, pagePath, imageFillMisses) : 0) + dropEmptyDuplicateFaqs($i); if (ch) fs.writeFileSync(file, $i.html()); }");
fs.writeFileSync(f, crlf ? t.replace(/\n/g, '\r\n') : t); console.log('patched ' + f);

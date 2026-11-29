// patch-clean-page.mjs <post-build.mjs> : switches the post-build hook from dropEmptyDuplicateFaqs to cleanPage (CRLF-safe, idempotent)
import fs from 'node:fs';
const f = process.argv[2]; const raw = fs.readFileSync(f, 'utf8'); const crlf = raw.includes('\r\n'); let t = raw.replace(/\r\n/g, '\n');
if (t.includes('cleanPage')) { console.log('already patched'); process.exit(0); }
if (!t.includes('dropEmptyDuplicateFaqs')) { console.error('hook not found'); process.exit(1); }
t = t.split('dropEmptyDuplicateFaqs').join('cleanPage');
fs.writeFileSync(f, crlf ? t.replace(/\n/g, '\r\n') : t); console.log('patched ' + f);

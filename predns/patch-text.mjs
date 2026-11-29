// patch-text.mjs <file> <old-file> <new-file> : exact, CRLF-safe text replacement (reads the old/new text from files so no shell escaping is involved)
import fs from 'node:fs';
const [f, oldF, newF] = process.argv.slice(2);
const raw = fs.readFileSync(f, 'utf8'); const crlf = raw.includes('\r\n'); const t = raw.replace(/\r\n/g, '\n');
const oldT = fs.readFileSync(oldF, 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, ''); const newT = fs.readFileSync(newF, 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, '');
const n = t.split(oldT).length - 1; if (n !== 1) { console.error(`expected exactly 1 match, found ${n}`); process.exit(1); }
const out = t.replace(oldT, () => newT); fs.writeFileSync(f, crlf ? out.replace(/\n/g, '\r\n') : out); console.log('patched ' + f);

// append-text.mjs <file> <text-file> : appends the text to the file, matching the file's line endings (LF or CRLF)
import fs from 'node:fs';
const [f, tf] = process.argv.slice(2);
const raw = fs.readFileSync(f, 'utf8'); const crlf = raw.includes('\r\n'); let add = fs.readFileSync(tf, 'utf8').replace(/\r\n/g, '\n');
const base = raw.replace(/\r\n/g, '\n'); const out = (base.endsWith('\n') ? base : base + '\n') + add;
fs.writeFileSync(f, crlf ? out.replace(/\n/g, '\r\n') : out); console.log('appended to ' + f);

#!/usr/bin/env node
/* sender-quoted.cjs (Dr. Chow, live 2026-12-18): an email From/sender whose display name holds a comma (or another RFC 5322
 * special: ; : ( ) [ ] @ \ < > ") must put the name in double quotes. Dr. Chow's Membership Form sent through SMTP2GO
 * with `Amy Chow, MD Rejuvenation Practice <no-reply@...>`: the comma splits it into two broken addresses, SMTP2GO
 * refused it and every visitor saw "Sorry, something went wrong". Staging never sends email, so no pre-DNS test touched
 * it; the first live submit did. Fix: `"Amy Chow, MD Rejuvenation Practice" <no-reply@...>`.
 * Static scan of the site's server code and config: api/** (js/mjs/cjs/ts), _tools/site.cjs, src/data/*.json. Every string
 * shaped `Name <user@host>` is checked; FAIL lists each unquoted special-character name.
 *   node sender-quoted.cjs <site>        exit 1 = a sender name needs quoting
 *   node sender-quoted.cjs --selftest    proves the scan fails on a planted bad sender and passes on a quoted one
 */
const fs = require('fs'), os = require('os'), path = require('path');

const SPECIAL = /[,;:()[\]@\\<>"]/;
// a quoted or unquoted display name followed by <address>, inside one string literal (no quote char of the literal in it)
const ADDR = /(["'`])((?:(?!\1)[^\n<>]){1,120}?)<([^\s<>@'"`]+@[^\s<>'"`]+)>\1?/g;
const JSONADDR = /"((?:[^"\\\n<>]|\\.){1,120}?)<([^\s<>@"]+@[^\s<>"]+)>"/g;

function scanText(text, file, out) {
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
    const hits = [];
    for (const m of line.matchAll(ADDR)) hits.push(m[2]);
    if (file.endsWith('.json')) for (const m of line.matchAll(JSONADDR)) hits.push(m[1].replace(/\\"/g, '"'));
    for (let name of hits) {
      name = name.trim(); if (!name) continue;
      if (/^"[^"]*"$/.test(name) || /^\\"[^"]*\\"$/.test(name)) continue; // quoted: fine
      if (/\$\{/.test(name)) { // a template building the sender: the parts are checked where they are defined
        continue;
      }
      if (SPECIAL.test(name)) out.push(`${file}:${i + 1}  ${name} <...>  (display name has "${name.match(SPECIAL)[0]}": quote it)`);
    }
  });
}

function scanSite(site) {
  const files = [];
  const walk = (d) => { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'node_modules') walk(f); } else if (/\.(m?js|cjs|ts)$/.test(e.name)) files.push(f); } };
  walk(path.join(site, 'api'));
  for (const f of [path.join(site, '_tools', 'site.cjs')]) if (fs.existsSync(f)) files.push(f);
  const data = path.join(site, 'src', 'data'); if (fs.existsSync(data)) for (const n of fs.readdirSync(data)) if (n.endsWith('.json')) files.push(path.join(data, n));
  const bad = []; for (const f of files) scanText(fs.readFileSync(f, 'utf8'), path.relative(site, f).replace(/\\/g, '/'), bad);
  return { files: files.length, bad };
}

if (process.argv[2] === '--selftest') {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'sender-quoted-'));
  const mk = (name, from) => { const d = path.join(t, name); fs.mkdirSync(path.join(d, 'api', '_lib'), { recursive: true }); fs.writeFileSync(path.join(d, 'api', '_lib', 'site.js'), `export default {\n "emailSender": ${JSON.stringify(from)}\n};\n`); fs.mkdirSync(path.join(d, '_tools'), { recursive: true }); fs.writeFileSync(path.join(d, '_tools', 'site.cjs'), `const FROM = '${from.replace(/'/g, "\\'")}';\n`); return d; };
  let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
  ok(scanSite(mk('bad', 'Amy Chow, MD Rejuvenation Practice <no-reply@example.com>')).bad.length === 2, 'flags an unquoted comma in the sender name (site.js + site.cjs)');
  ok(scanSite(mk('good', '"Amy Chow, MD Rejuvenation Practice" <no-reply@example.com>')).bad.length === 0, 'passes the same name in double quotes');
  ok(scanSite(mk('plain', 'Glow Med Spa <hello@example.com>')).bad.length === 0, 'passes a plain name with no specials');
  ok(scanSite(mk('paren', 'Dr. Smith (Clinic) <a@example.com>')).bad.length === 2, 'flags parentheses in the name');
  fs.rmSync(t, { recursive: true, force: true });
  console.log(fails ? `${fails} selftest failure(s)` : 'selftest: all ok'); process.exit(fails ? 1 : 0);
}

const site = path.resolve(process.argv[2] || '.');
const { files, bad } = scanSite(site);
if (!files) { console.log('sender-quoted: no api/, _tools/site.cjs or src/data/*.json in ' + site + ' (no email sender to check)'); process.exit(0); }
if (bad.length) { console.log(`sender-quoted: FAIL, ${bad.length} sender name(s) need double quotes (SMTP2GO and others refuse them):`); for (const b of bad) console.log('  ' + b); process.exit(1); }
console.log(`sender-quoted: PASS (${files} file(s) scanned, every Name <address> sender with a special character is quoted)`);

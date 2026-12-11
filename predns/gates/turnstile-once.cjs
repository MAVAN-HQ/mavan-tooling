#!/usr/bin/env node
/* turnstile-once.cjs (MyWellness, live 2026-12-11; Zare had it too): a Turnstile token can be verified only ONCE.
 * MyWellness's form script posted one submit's token to /api/form-hook AND /api/form-email, and both functions checked it
 * with Cloudflare: the second check failed (timeout-or-duplicate), so the Info@ email was never sent and every visitor
 * saw the error, while Turnstile itself showed challenges passing. Every test had stubbed the endpoints or run on staging.
 * Static scan of the site's client code (src/): FAIL when one submit can post to both the webhook endpoint and the email
 * endpoint, i.e. a post to the email endpoint that is not the `else` branch of the webhook post. The fix is one request
 * per submit (the webhook function checks the token once and sends the email itself).
 *   node turnstile-once.cjs <site>       exit 1 = a submit can verify one token twice
 */
const fs = require('fs'), path = require('path');
const site = path.resolve(process.argv[2] || '.'); const src = path.join(site, 'src');
if (!fs.existsSync(src)) { console.log('turnstile-once: no src/ in ' + site); process.exit(2); }
const files = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'node_modules') walk(f); } else if (/\.(astro|ts|js|mjs|tsx|jsx)$/.test(e.name)) files.push(f); } })(src);
const bad = []; let scanned = 0;
for (const f of files) {
  const code = fs.readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
  const HOOK = /hookEndpoint|HOOK_ENDPOINT|['"`]\/api\/form-hook/; const MAIL = /emailEndpoint|EMAIL_ENDPOINT|['"`]\/api\/form-email/;
  if (!HOOK.test(code) || !MAIL.test(code)) continue; scanned++;
  // helpers that post to one endpoint (const send = (...) => post(hookEndpoint, ...)): calls to them count as that post
  const helper = (re) => [...code.matchAll(/(?:const|let|function)\s+(\w+)\s*=?\s*(?:\([^)]*\)|\w+)?\s*=>?\s*\{?[^;\n]*?(?:post|fetch)\(\s*([\w.'"`/-]+)/g)].filter((m) => re.test(m[2])).map((m) => m[1]);
  const hookFns = helper(HOOK), mailFns = helper(MAIL);
  const isPost = (line, re, fns) => (/(post|fetch)\(\s*[^,)]*/.test(line) && new RegExp(`(post|fetch)\\(\\s*(${re.source})`).test(line)) || fns.some((fn) => new RegExp(`\\b${fn}\\(`).test(line) && !new RegExp(`(const|let|function)\\s+${fn}\\b`).test(line));
  const lines = code.split('\n'); const hookAt = [], mailAt = [];
  lines.forEach((l, i) => { if (isPost(l, HOOK, hookFns)) hookAt.push(i); if (isPost(l, MAIL, mailFns)) mailAt.push(i); });
  if (!hookAt.length || !mailAt.length) continue;
  for (const i of mailAt) {
    const here = lines[i], prev = lines.slice(Math.max(0, i - 2), i).join(' ');
    const exclusive = /\belse\b/.test(here) || /\belse\s*\{?\s*$/.test(prev.trim());
    if (!exclusive) bad.push(`${path.relative(site, f).replace(/\\/g, '/')}:${i + 1}: posts to the email endpoint in the same submit as the webhook post (line ${hookAt[0] + 1}); one Turnstile token would be verified twice`);
  }
}
for (const b of bad) console.log('FAIL ' + b);
console.log(`turnstile-once: ${scanned} client file(s) posting to both endpoints, ${bad.length} double-verify path(s)`); process.exit(bad.length ? 1 : 0);

#!/usr/bin/env node
/* render.cjs: regenerate REGISTRY.md from registry.json.   node predns/render.cjs */
const fs = require('fs'), path = require('path');
const reg = JSON.parse(fs.readFileSync(path.join(__dirname, 'registry.json'), 'utf8'));
const CLASSES = ['seo', 'content', 'redirects', 'forms', 'tracking', 'legal-privacy', 'security-headers', 'images-media', 'layout-visual', 'interaction', 'a11y', 'performance', 'build-hygiene', 'cms-sanity', 'dns-infra', 'schema-structured-data', 'process'];
const sev = { blocker: 0, high: 1, medium: 2 };
const how = (e) => (e.coveredBy ? 'gate ' + e.coveredBy : e.auto ? 'auto ' + e.auto.kind : 'manual') + (e.manual && (e.auto || e.coveredBy) ? ' + manual' : '');
const md = ['# MAVAN pre-DNS registry', '', `Generated ${new Date().toISOString().slice(0, 10)}. ${reg.length} entries. Each is a problem we have already hit. \`node predns/predns.cjs --site <repo>\` must pass before DNS. See README.md.`, '', 'How each is checked: **auto** = script, **gate** = covered by an umbrella gate (PD-GATE-1 test-gates, 2 QA engine, 3 launch audit), **manual** = signed line in predns-signoff.json. "Hit again" counts repeats: a repeat means the check was too weak.', ''];
for (const c of CLASSES) {
  const es = reg.filter((e) => e.class === c).sort((a, b) => sev[a.severity] - sev[b.severity] || a.id.localeCompare(b.id)); if (!es.length) continue;
  md.push(`## ${c} (${es.length})`, '', '| ID | Sev | Problem | Check | Stage | First seen | Hit again |', '|---|---|---|---|---|---|---|');
  for (const e of es) md.push(`| ${e.id} | ${e.severity} | ${e.title.replace(/\|/g, '/')} | ${how(e)} | ${e.stage || 'post-build'} | ${(e.firstSeen && e.firstSeen.client) || ''} ${(e.firstSeen && e.firstSeen.date) || ''} | ${(e.recurrences || []).length} |`);
  md.push('');
}
fs.writeFileSync(path.join(__dirname, 'REGISTRY.md'), md.join('\n')); console.log(`REGISTRY.md: ${reg.length} entries`);

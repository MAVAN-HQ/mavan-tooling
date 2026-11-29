// resolve.cjs: load `cheerio` and `playwright` for the site tools without any of them being installed in mavan-tooling itself.
// Fallback chain, first hit wins:
//   1. the site repo (the --site dir, default cwd) node_modules
//   2. mavan-tooling's own node_modules (if one is ever added)
//   3. ../migration-tools/node_modules (the shared copy that holds Playwright and cheerio today)
//   4. playwright only: the path in the QA_PLAYWRIGHT environment variable (a folder that contains node_modules, or the package folder itself)
// If nothing resolves, the error names every place that was tried.
const path = require('node:path');
const { createRequire } = require('node:module');

const TOOLING = path.resolve(__dirname, '..', '..');

function candidates(siteDir, name) {
  const list = [];
  const add = (label, base) => list.push({ label, base });
  add('site repo (' + siteDir + ')', path.join(siteDir, 'noop.js'));
  add('mavan-tooling (' + TOOLING + ')', path.join(TOOLING, 'noop.js'));
  add('migration-tools (' + path.resolve(TOOLING, '..', 'migration-tools') + ')', path.join(TOOLING, '..', 'migration-tools', 'noop.js'));
  if (name === 'playwright' && process.env.QA_PLAYWRIGHT) {
    const q = path.resolve(process.env.QA_PLAYWRIGHT);
    add('QA_PLAYWRIGHT (' + q + ')', path.join(q, 'noop.js'));
    add('QA_PLAYWRIGHT package folder (' + q + ')', path.join(q, 'package.json'));
  }
  return list;
}

function load(name, siteDir) {
  const tried = [];
  for (const c of candidates(siteDir || process.cwd(), name)) {
    try { return createRequire(c.base)(name); } catch (e) { tried.push('  - ' + c.label + (e.code && e.code !== 'MODULE_NOT_FOUND' ? ' [' + e.code + ']' : '')); }
  }
  // QA_PLAYWRIGHT may point straight at the package folder itself
  if (name === 'playwright' && process.env.QA_PLAYWRIGHT) {
    try { return require(path.resolve(process.env.QA_PLAYWRIGHT)); } catch { /* fall through */ }
  }
  const err = new Error(`site-tools: cannot find "${name}". Looked in:\n${tried.join('\n')}\nInstall it in the site repo, or in ../migration-tools.` + (name === 'playwright' ? ' Or set QA_PLAYWRIGHT.' : ''));
  err.code = 'SITE_TOOLS_MODULE_MISSING';
  throw err;
}

module.exports = { cheerio: (siteDir) => load('cheerio', siteDir), playwright: (siteDir) => load('playwright', siteDir), load };

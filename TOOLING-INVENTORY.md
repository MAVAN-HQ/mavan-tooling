# MAVAN tooling inventory

2026-11-29. Taken from the files and git state in `D:\Claude Code Projects`. All repos are under the `MAVAN-HQ` GitHub org. Nothing here was run except where it says so.

---

## 1. What we have

### Shared tools (one copy, every site can use it)

| Tool | Repo | What it is |
|---|---|---|
| Machine bootstrap | `mavan-tooling` | `bootstrap-check.ps1`: checks and fixes Node, npm and Git (Windows) |
| **QA engine** | `mavan-tooling/qa` | Checks a built site for 14 faults and 5 smells (21 rules). Works on a local `dist` or a live URL. Has a self-test. |
| **Pre-DNS registry** | `mavan-tooling/predns` | The launch gate. 377 logged problems; 267 need a person to sign, about 110 have a machine check. |
| Scaffold | `mavan-scaffold` | `new.js` creates a client site. `spec.js` turns a Figma frame into measured numbers. Add-on: batched Sanity publish. |
| Component library | `mavan-library` | 23 Astro components, pulled by copying. |
| Template shelf | `mavan-templates` | Static HTML templates plus client skins, with pixel compare and widget tests. |
| Earlier Astro templates | `template-1` to `template-4` (+ `-demo`), `service-template-*`, `service-content-template` | Where the library was promoted from. |
| Component showcase | `mavan-popups` | Hundreds of screenshot-rebuilt components, one route each, with a Studio. |
| Client reports | `client-reports` | Monthly PDF reports from GA4, Search Console and Business Profile |
| Reports index | `client-reports-index` | Vercel page listing every client's PDFs from Drive. Not yet run against the real folder. |
| Portfolio dashboard | `client-dashboard` | 35-client dashboard from the Data Bloo CSV. Private. |

### Added 2026-11-29 (from the Heka / Balance / Marylebone diff; see `TOOLING-DIFF-heka-balance-marylebone.md`)

| Tool | Where | What it is |
|---|---|---|
| Postbuild checks in the scaffold template | `mavan-scaffold/template/scripts` | Merged CSP generator, `check-alt`, `check-anchors`, `check-keyframes`, `check-breadcrumbs`, `strip-css-comments`, `generate-llms-txt`. Run on every new site's build. Self-test: `mavan-scaffold/selftest-template.cjs`. |
| `dist-tuning` add-on | `mavan-scaffold/addons` | Optional: `prune-css`, `rename-sitemap`, `minify-assets` |
| `sanity-guards` add-on | `mavan-scaffold/addons` | Optional: `check-content`, `readback`, `copy-to-production` |
| `site-tools` | `mavan-tooling/site-tools` | Any site: `seo-check`, `check-links`, `live-compare`, `psi-all`, `psi-one`, `style-snapshot` (+ compare) |
| Standards | `mavan-tooling/standards` | `MAVAN-PERFORMANCE-CHECKLIST.md`, `MAVAN-STUDIO-STANDARD.md` (copies of Heka's) |

### Written process (in `mavan-tooling`)

`MIGRATION-TO-LAUNCH-SOP`, `TEMPLATE-COMPLETENESS-CHECKLIST`, `ELEMENTOR-MIGRATION-AUDIT-CHECKLIST`, `QA-COVERAGE-MATRIX`, `CLAUDE.md` (all tracked). `FIGMA-MIGRATION-SOP`, `NEW-CLIENT-END-TO-END`, `SANITY-CONTENT-PIPELINE` exist but are **not tracked** (section 2).

### Copied into several site repos (can drift)

| Script | Found in |
|---|---|
| `test-gates.mjs` (regression gates on the build) | newera-new, artistry-new, beyond-new, enlightened-new |
| `check-guards.mjs` (CMS and alt/keyframe guards) | same four |
| `diff/launch-audit.mjs`, `launch-checklist.mjs`, `redirect-rehearsal.mjs` | same four |
| `dist-snapshot.cjs` (prove a refactor changed nothing) | Balance-Rebuild, Reddy, marylebone, newera-new, artistry-new, beyond-new, enlightened-new |
| `generate-csp`, `preflight-check` | every site |
| `prune-css` | newera-new, marylebone |
| `scripts/sanity/*` (fetch, check-studio, seed, export, debounce) | newera-new, artistry-new, beyond-new, enlightened-new, heka, marylebone, Balance-Rebuild |
| `design/tools/*` (site-checks, extra-checks, scroll-containers, full-audit, parity, hover-audit, interaction-tests) | artis-new, lhp-new, ivory-new, mavan-new |
| `check-internal-links`, `check-placeholders` | artis-new, lhp-new |

### Written for one site (reusable as a pattern)

- **newera-new** is the most complete: design intake (`design/`), Julia's sheet and Marco's fills (`sheet/`), content builders (`content/`), image pipeline (`images/`), live-copy parity and exact-copy checks (`parity/`, `diff/`), `freeze/`, `test-all.mjs`.
- **marylebone**: postbuild checks (`check-alt`, `check-anchors`, `check-breadcrumbs`, `check-keyframes`, `check-studio-counts`, `generate-llms-txt`).
- **heka**: `tools/` (link check, diff against export and sheet, redirects, coverage).

---

## 2. Local only: not in any repo

| Folder | Size | What it holds | Suggestion |
|---|---|---|---|
| `Template-Build-Pack` | 14 files | Ben's prompts, contract, Marco/Amanda grid, START-HERE, `tools/check-export.cjs` | New repo, or a folder in `mavan-tooling`. This is the template process. |
| `template-spec` | 8 files, 0.3 MB | The 52-section / 124-page-type catalog. `mavan-templates` and the QA engine's planned template-fit check both depend on it. | Repo it (small, depended on) |
| `template-census` | 119 files, 30 MB | The research behind the 20 sections, crawl scripts, `PER-CLIENT-CHECKLIST.md`, the packs for Ben and Marco | Repo the scripts and docs; leave out crawl logs and `census.json` bulk |
| `migration-tools` | 2,659 files, about 2.9 GB | The shared Playwright the QA engine borrows, plus `visual-parity-check`, `a11y-scan`, overflow and contrast scans, and hundreds of per-client scripts for NewEra, NovaGen, ReWind and BTN | Split it: about a dozen shared scripts into `mavan-tooling`, the per-client scripts archived. The QA engine currently depends on a folder that has no repo. |
| `qa-audit-newera` | 2,581 files, 0.75 GB | Audit output and evidence | Evidence, not tooling. Archive or delete when you decide. |
| `mywellness-proof` | 505 files, 0.25 GB | A proof build | Decide whether it is still needed. |
| `heka-source`, `heka-source-v1`, `ulm-Grotesk`, `wulkan`, `ABC-Normal`, `DM Sans`, `Jakarta Sans`, `balance-inbox`, `_inbox` | not opened | Source drops, fonts, client files | I have not looked inside these. |

Also loose in the workspace root: `LIVE-INTEGRATIONS-2026-11-14.md`, `pre-dns-audit-2026-11-05.md`, `BALANCE_AESTHETICS_COMPLETE_DEVELOPMENT_WORKFLOW.md`, `balance-step-list.md`, `balance-full-breakdown.md`, `scripts_tmp_edit.mjs`, `_qa-enl-psi.json`.

## 3. In a repo but uncommitted: the important one

**Update 2026-11-29:** `mavan-scaffold` now also has uncommitted work (the template scripts, `selftest-template.cjs`, two add-ons), and `mavan-tooling` gained `site-tools/`, `standards/`, three registry entries and the diff note. The list below is what was there before.

**`mavan-tooling` had 33 uncommitted changes**, and this is the shared infrastructure:
- 11 new `predns/` scripts (`post-cutover`, `redirect-live`, `oldurls-live`, `image-parity`, `canon-audit`, `dupe-images`, `spy-check`, `evidence-static`, and three patch helpers), which the registry calls
- `predns/registry.json` and `REGISTRY.md` modified (the 377-entry list)
- the QA engine changed: `rules.json`, `run.cjs`, `selftest.cjs`, `lib/detect.cjs`, `lib/findings.cjs`, and 3 new fixtures
- 3 SOPs untracked (`FIGMA-MIGRATION-SOP`, `NEW-CLIENT-END-TO-END`, `SANITY-CONTENT-PIPELINE`) and `qa-out/`
- this inventory file

If this machine failed today, that work would be lost. Pushing it is your call.

Other repos with uncommitted work (mostly client work in progress, not tooling): Enlightened-Medical (14), artistry-new, enlightened-new, FAB-Face-Body (8 each), beyond-new (5), Dental-Care-Burlington, Serenity, Vida-Dental-Spa (6 each), mavan-popups (6), newera-new (4), AmyChow (4), Balance-Rebuild (3), Artistry-Skin-Hormone (3). `Reddy` has 2 unpushed commits.

Housekeeping: `mavan-popups` pushes to a repo named `example-work`; `Balance-Rebuild` pushes to `Balance`, and `Balance` to `balanceawfl`; `Enlightened` is on a detached HEAD; `newera` (old) and `newera-new` both exist.

---

## 4. What we can expand or work on

In the order I'd do them:

1. **Get the tooling repo safe.** Commit and push the 33 changes in `mavan-tooling`, then bring in `template-spec`, `Template-Build-Pack` and the shared part of `migration-tools`.
2. **De-copy the QA and launch scripts.** `test-gates`, `check-guards`, `launch-audit`, `dist-snapshot`, `generate-csp` and `scripts/sanity` exist in 4 to 7 repos each. Move one version into a shared place and have sites call it. This is the biggest structural problem in the QA matrix.
3. **Finish the QA engine.** Missing, per its README: adapters for the older audits, baseline diff, template-fit check against `template-spec/expected.json`, regression-from-defect loop, component registry (needed to turn on its two disabled rules).
4. **Template-to-Astro tooling.** The new process has nothing yet beyond `check-export.cjs`. Candidates: an export reader that generates the section components, the theme file from the tokens block, and the page data.
5. **Automate more of the registry.** 267 of 377 entries need a person. Turning the repeat offenders into machine checks (placeholders, redirects, tracking, forms) is the biggest time saver at launch.
6. **Performance gate.** PageSpeed is by hand. No automated Core Web Vitals or size check.
7. **Phase C scaffolding.** Project naming, git init and repo creation are still by hand.
8. **Tracking and forms checks.** Marked LATER in the QA matrix until forms are wired.
9. **Run `client-reports-index` against the real Drive folder.** Built and tested, never run live.
10. **Library promotion.** `mavan-library` has 23 components; the new section designs from Ben are the next candidates once the Astro components exist.

## Not checked
I did not run any tool today except `check-export.cjs`, did not open the "not opened" folders above, did not inventory `_archive` or the older per-client folders, and read the SOPs only by their first lines.

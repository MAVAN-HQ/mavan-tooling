# Shared QA / preflight tooling vs Heka, Balance, Marylebone

2026-11-29. What the three reference sites carry that the shared tooling (`mavan-scaffold/template`, `mavan-tooling/qa`, `mavan-tooling/predns`) does not. "Balance" is `Balance-Rebuild` (the live Balance repo). Based on file headers and diffs, not on running anything.

## 1. Preflight: nothing new

`scripts/preflight-check.js` is **byte-identical** (same hash, 82 lines) in the scaffold template, Heka, Balance-Rebuild and Marylebone. No drift, nothing to port.

## 2. CSP generator: three real divergences from the scaffold

The scaffold's `generate-csp.js` (93 lines) is the oldest. Each site fixed a different gap, and none went back to the scaffold. Marylebone's is 170 lines.

| Fix | Found in | What it prevents | In scaffold? |
|---|---|---|---|
| Skip JSON-LD (`type="application/ld+json"`) when hashing inline scripts | Balance, Marylebone | One unique hash per page in the header (61 hashes on Marylebone) for data the browser never executes | No |
| Derive `frame-src` from the `<iframe>`s in the build, plus runtime origins (GTM, Hotjar, Cloudflare Turnstile) that scripts create later | Marylebone | An embed or the captcha silently blanked; a hand-added origin dropped on the next build | No |
| Hash inline event handlers (`onsubmit="..."`) and add `'unsafe-hashes'` | Heka | Forms that use inline handlers blocked by CSP | No |

Port these three into the scaffold's generator. They are fixes to a bug class, so the registry should say so (see section 5).

## 3. Postbuild and prebuild checks the scaffold does not have

The scaffold template ships only `generate-csp.js` and `preflight-check.js`. These live in the sites:

| Check | Where | What it asserts | Shared QA engine | Pre-DNS registry |
|---|---|---|---|---|
| `check-alt.mjs` | Marylebone | Every image has alt text, or is on an allow-list saying why it has none (Julia found 151 empty alts after launch) | No | PD-264 manual |
| `check-anchors.mjs` | Marylebone | Every `#fragment` link lands on something | No | PD-003 (covered by a gate; not checked whether that gate tests fragments) |
| `check-breadcrumbs.js` | Marylebone | The BreadcrumbList schema equals the visible trail on every page | No | No matching entry |
| `check-keyframes.js` | Marylebone, newera-new (`check-guards`) | An animation never names a missing `@keyframes` | No | PD-232, PD-286 manual |
| `check-content.mjs` | Marylebone, Balance | Content matches what the code assumes (photo exists, no `x.png` beside `x.webp`, references resolve) | No | PD-186, PD-313, PD-370 (not checked: type) |
| `check-routes-in-cms.mjs` + `routes-not-in-cms.json` | Marylebone, newera-new | Every route is in the CMS or on a list saying why not | No | PD-311 manual |
| `check-studio-counts.mjs` | Marylebone | Studio folder counts in titles are not stale | No | None |
| `generate-llms-txt.js` | Marylebone | Writes `dist/llms.txt` from the built pages | No | PD-099 checks charset and placeholders only |
| `prune-css.js` | Marylebone, newera-new | Each page ships only the CSS it uses (86 pages x 194 KB before) | No | PD-278 (partly) |
| `strip-css-comments.js` | Marylebone | No build notes or team names in served CSS | No | PD-278 auto (names) |
| `rename-sitemap.js` | Balance | Publishes `sitemap_index.xml` so a submitted Search Console URL keeps working | No | PD-027, PD-028, PD-362 |
| `minify-assets.mjs` | Heka | Minifies `public/` CSS and JS, which Astro does not | No | PD-290 |
| `dist-snapshot.cjs` | Balance, Marylebone, newera-new and 4 more | Prove a refactor left `dist/` byte-identical | No | PD-227, PD-344 |

## 4. Heka's `tools/` (the most reusable set)

| Tool | What it does | Why it matters |
|---|---|---|
| `psi-all.mjs`, `psi-one.mjs` | PageSpeed Insights for every page, worst of N runs, plus the detail needed to fix one page | The QA matrix lists performance as **GAP** and "PSI by hand". A working script exists. |
| `seo-check.mjs` | The Semrush site-audit checks on the built site: H1 count, title/description length, duplicates, empty anchor text, links through redirects, orphans, text-to-HTML ratio, alt, external links | Overlaps the QA engine's `seo.heading-order` only. Most of it is new. |
| `style-snapshot.mjs` | Hash of computed style of every element at phone and desktop width, for two builds, plus script errors and the form POST | This is the "baseline diff" the QA README lists as not built. |
| `live-compare.mjs` | Every page of a deployed site vs the local `dist/` | Proves a deploy served what the build produced. No registry entry. |
| `check-links.mjs` | Every internal href/src/srcset/url() resolves to a built file, and internal links are page paths, never full URLs | Matches the standing "internal links are page paths" rule. Registry PD-001, PD-014, PD-025 etc. |
| `coverage.mjs` | Is every visible string editable in Sanity? Lists hard-coded text | Registry PD-014, PD-066, PD-067 (manual). |
| `diff-against-export.mjs`, `diff-against-sheet.mjs`, `diff-sheet-tabs.mjs` | Built site vs the design export and vs Julia's sheet | Closest thing to the "template-fit" check the QA README plans. |
| `optimize-images.mjs`, `make-gallery-sizes.mjs`, `build-redirects.mjs` | Gentle JPEG recompression, gallery srcset sizes, redirects | Image pipeline is already in registry PD-180, PD-275, PD-276. |

## 5. Balance's Sanity verification

Balance has the Sanity checks that prove a content move lost nothing, which the scaffold's batched-publish add-on does not include:
- `roundtrip.mjs` (documents back to the original modules, with `--break` to prove the check can fail), `readback.mjs`, `verify.mjs`, `compare-blog-dist.mjs`, `copy-to-production.mjs` (scratch to production with a read-back compare). Registry has PD-364 and PD-317 (manual).
- `alt-one-per-photo.mjs`, `hide-shared-alt.mjs`: one alt text per photo, stored once.

## 6. What the shared QA engine already covers vs these sites

The engine's 21 rules are all page-geometry, media, run-time and a few typography checks. **None** of the section 3 or 4 checks is in it. The two sets do not overlap, which is the useful part: nothing here needs to be merged into an existing rule, it is all additive.

## 7. Candidates to port, in order

1. **CSP generator**: take Marylebone's version (it already holds the JSON-LD skip), add Heka's handler hashing, put it in `mavan-scaffold/template/scripts/`. Then log the three fixes in the registry in the same commit, per the standing rule.
2. **A shared postbuild bundle**: `check-alt`, `check-anchors`, `check-breadcrumbs`, `check-keyframes`, `check-content`, `strip-css-comments`, `prune-css`, `generate-llms-txt`, `rename-sitemap`, `minify-assets`. All are stand-alone scripts that read `dist/`. They would become the scaffold's default `postbuild` chain.
3. **`psi-all` and `seo-check`** into `mavan-tooling` as shared tools. They close the performance gap and most of the SEO audit.
4. **`style-snapshot`** as the engine's baseline diff.
5. **Turn registry manual entries into machine checks** using these scripts: PD-264 (alt), PD-286 (keyframes), PD-311 (routes in CMS), PD-004 (orphans, from `seo-check`).

## 7b. What was ported (2026-11-29, nothing committed)

| Item | Now lives in | Proof |
|---|---|---|
| CSP generator, all three fixes merged (runtime frames are detected from the build, not hard-coded) | `mavan-scaffold/template/scripts/generate-csp.js` | `mavan-scaffold/selftest-template.cjs`: clean fixture passes; removing each fix makes its assertion fail |
| `check-alt`, `check-anchors`, `check-keyframes`, `check-breadcrumbs`, `strip-css-comments`, `generate-llms-txt` (generalised; config in `scripts/*.json`) | `mavan-scaffold/template/scripts/` plus `lib/dist.mjs`, wired into the template `postbuild` | Same self-test (32 checks); a real scaffolded Astro 7 build ran the whole chain clean |
| `prune-css`, `rename-sitemap`, `minify-assets` | `mavan-scaffold/addons/dist-tuning/` (optional) | Add-on self-test, 16 checks; prune-css and rename-sitemap also run on the real scaffold build |
| `check-content`, `readback`, `copy-to-production` | `mavan-scaffold/addons/sanity-guards/` (optional) | Add-on self-test, 14 checks; network paths not run |
| `seo-check`, `check-links`, `live-compare`, `psi-all`, `psi-one`, `style-snapshot` (+ `compare`) | `mavan-tooling/site-tools/` | Self-test 30 checks; run on real Heka and Marylebone builds; psi run against heka-chi.vercel.app |
| Heka's performance checklist and Studio standard | `mavan-tooling/standards/` (copies) | Read; not edited |
| Registry | PD-375, PD-376, PD-377 added; recurrence on PD-264 | `predns/selftest.cjs` passes |

**Not ported, and why:** Marylebone `check-routes-in-cms` and `check-studio-counts` (written for Marylebone's code; newera-new's `check-guards.mjs` and `check-studio.mjs` are the generalised versions); Balance `roundtrip`, `verify`, `compare-blog-dist` (tied to Balance's `hydrate.ts`); Heka `coverage` (reads Heka's document shape), `diff-against-export` and `diff-against-sheet` (design-export specific), `optimize-images`, `make-gallery-sizes`, `build-redirects`.

**Open items found while porting**
1. PD-027 forbids `sitemap_index.xml` in robots.txt, but Balance deliberately publishes that name (Julia's sheet). The registry and the sheet disagree.
2. newera-new's `check-studio.mjs` does not check duplicate or missing entries in `studio/schemaTypes/index.ts` (Marylebone's did); no shared check covers it.
3. No gate runs the new postbuild checks at pre-DNS time yet (it would fail every current site until they copy the scripts). Needs Eli's decision.
4. The three existing sites still carry their own CSP generators; they only get the fixes if someone copies the new one in and rebuilds.
5. `style-snapshot` was not stable on Heka's home page on desktop (2 elements differ between two snapshots of one build; probably a timer-driven script).

## 8. Not checked

I read file headers and diffed the CSP generators and preflight. I did not run any of these scripts, did not read each one in full, and did not check that the registry's `PD-GATE-*` gates actually invoke any of them. Where a registry entry is listed, I matched it by title and symptom only, and a loose match may not be the same defect.

# New client, end to end: compose → prod → Sanity

The spine for a **new client built from the composer**. It does not repeat the
other documents; each phase names the one that owns the detail.

| document | owns |
|---|---|
| `MIGRATION-TO-LAUNCH-SOP.md` | Elementor → Astro migrations; Phase 5 CMS, Phase 6 verification, Phase 7 DNS, Phase 8 watch, the cost model, the settled decisions |
| `FIGMA-MIGRATION-SOP.md` | rebuilding an existing site from Figma |
| `SANITY-CONTENT-PIPELINE.md` | making any site Sanity-ready: snapshot, audit, export, verify, import (steps 0–6) |
| `MAVAN-HQ/example-work` → `library/CONTRACT.md` | the component contracts, the composer, the isolation rules |
| this file | the order, the gates, and where the composer path differs |

## Read this first

**Every link in this chain is proven. The chain is not.** Three different
repos each proved one span, and no site has yet run all three:

- **compose → build**: `example-work`. Composed in the V2.1 interface, exported
  to a build file, rebuilt from that file alone, node and browser agreeing 0
  errors (`v3-plumbing`).
- **site → Sanity**: Balance. Snapshot, export, verify, import — 298 documents,
  counts matched (`SANITY-CONTENT-PIPELINE.md` steps 0–6).
- **Sanity → site**: Artis. Live, in production, described below.

So the risk on a first real client is not in any one phase. It is in the two
joins, and both are named in "What is not built yet".

## The rule that governs the whole thing

**The composer's build file is the source of truth until content freeze.
Sanity gets a one-way copy. The direction flips once, and never flips back.**

A client editing in Sanity while copy is still changing in the build file
guarantees drift, and there is no merge — whoever saves last wins and nobody
finds out for a month. Freeze, then seed, then hand over.

## The phases

| # | Phase | What runs | Gate — do not pass until |
|---|---|---|---|
| 0 | **Intake** | Figma link, Julia's sheet, git + Vercel created | Sheet exists. It beats the live site on H1/title/meta |
| 1 | **Scaffold** | `npm run preflight`, then `mavan-scaffold cli/new.js` | Preflight clean; repo builds empty |
| 2 | **Library check** | Count the client's real content against each variant's `capacity` | Every section the sheet calls for has an `approved` variant that fits. Shortfalls are built and admitted **before** composing, never during |
| 3 | **Compose** | The composer at `/studio`; export the build file | Build file validates: 0 errors, both node and browser |
| 4 | **Build** | `npm run build` (postbuild writes sitemap + CSP hashes into `vercel.json`) | Build clean; `vercel.json` committed with the code |
| 5 | **Verify** | QA one page per template group at 375 / 768 / 1920; computed values read in the browser, not eyeballed | Matches the Figma frames at every width |
| 6 | **Deploy** | Push to `master` → Vercel auto-deploys to the staging URL | PageSpeed on the deployed URL; console clean; real form submissions land |
| 7 | **Content freeze** | Announce it. The build file stops being edited | Written down, with a date |
| 8 | **Seed Sanity** | `SANITY-CONTENT-PIPELINE.md` steps 0–6 | Counts match the export report (remember: **N + 12** system docs) |
| 9 | **Read side** | Schemas + Studio + `prebuild` fetch (the Artis pattern below) | A published edit reaches the built site |
| 10 | **Launch** | `MIGRATION-TO-LAUNCH-SOP.md` Phase 7 | — |
| 11 | **Watch** | Phase 8 | — |

Phases 0–6 are the composer path. **Phases 10 and 11 are identical for every
MAVAN site.** Phases 8 and 9 are *not* — they depend on the shape of the site,
which is the next section. (An earlier draft said 8 onward was identical for
everything. That was wrong; the Balance thread corrected it.)

## The read side, as Artis actually does it

This is the part `SANITY-CONTENT-PIPELINE.md` lists as step 7 "not built yet".
It is built, it is in production on Artis, and it is the pattern to copy.

```jsonc
// package.json
"prebuild": "node scripts/fetch-sanity-content.mjs",   // Sanity -> JSON on disk
"build":    "astro build",                             // Astro builds against the JSON
"postbuild":"node scripts/generate-csp.js"             // CSP hashes -> vercel.json
```

Four properties, each load-bearing:

1. **Content is baked at build time.** `@sanity/client` only — no runtime reads,
   no Sanity in the browser, no bandwidth per visitor. The site stays static.
2. **The snapshot is committed to git, not ignored.** `src/data/generated/*.json`.
3. **A CMS outage can never block a deploy.** If Sanity is unreachable, returns
   zero documents, or the env vars are missing, the fetch logs a warning and
   **exits 0** — the build proceeds against the last committed snapshot. Stale
   and present beats correct and absent.
4. **`useCdn: false`.** A build fetch is one shot and must see a just-published
   edit. The CDN's cache lag exists for high-volume client reads; it is wrong here.

Plus: the Studio is a **separate app** in `studio/`, with its own
`node_modules` — not mounted inside the client site. Schemas split
`documents/` (page types) from `objects/` (sections). `studio/scripts/seed.mjs`
is the one-time push of current content into Sanity, and
`scripts/fetch-sanity-content.mjs`'s `clean()` is its exact inverse, so the
round trip is lossless.

Env (Vercel project + local `.env`): `SANITY_PROJECT_ID`, `SANITY_DATASET`,
`SANITY_API_TOKEN`.

## The image decision, which is also the Sanity decision

These are one decision, not two, and the repos currently disagree with
themselves. Counted, not assumed:

| | `astro:assets` | plain `/public` path strings |
|---|---|---|
| Balance (rebuild) | **35 files** | 2 |
| Artis (the proven read side) | 2 files, none Sanity-fed | all Sanity-fed content |
| `mavan-scaffold/template` (what a new client starts from) | **0** | — |
| composer library components | 0 | plain `<img>` |

Sanity stores a **repo path string**. A plain `<img src="/images/x.webp">` can
use that directly, which is exactly why Artis's read side works and was simple
to build. `astro:assets` cannot: it needs an *imported* image object to hash
the file and generate a responsive `srcset`, so a path from Sanity has to go
through a per-folder path→import lookup in every data module. That is the work
Balance has in front of it, and Artis never had to do.

So:

- **Today**, the composer library and the scaffold both use plain `<img>`, so a
  new composer-built client lands on Artis's easy path and its read side
  transplants as-is.
- **That is only true because composer sites currently have no responsive
  images and no asset hashing at all.** The easy Sanity join is a symptom of a
  quality gap, not a design win.
- **The moment the library adopts `astro:assets`** — which the house image
  standard calls for, and which Balance follows in 35 files — composer sites
  inherit Balance's problem (a) in full.

**Decide the image pipeline before the first client, not after.** Adopting
`astro:assets` in the library later means retrofitting the read side on every
site already launched. Pick one:

1. **Plain paths everywhere.** Sanity join stays trivial. Accept no `srcset`,
   no hashing, and manual discipline on source sizes.
2. **`astro:assets` in the library**, and build the path→import lookup once, in
   the library, where every composer site inherits it. More work now; it is the
   only option that matches the house standard and does not have to be redone.

Recommendation: **2**, and build the lookup as part of the library rather than
per site — but this is Eli's call and it gates the first client.

## Where composer sites differ from migrations and rebuilds

**Must differ** — the content source (composer slots vs live scrape + sheet +
Figma), SEO carryover (a new client has no route map or 301s; a migration
lives or dies on them), and the parity target (a composer site is checked
against its *contract*; a rebuild against the Figma frame and the live site).

**Must not differ** — preflight, scaffold, tokens, build + CSP, dist snapshot,
Vercel deploy, forms and tracking, the Sanity pipeline, QA widths, commit gates.

**Has differed only by accident, and should stop** — process logs, QA
artifacts, when trackers load, and commit size.

**Phases 8 and 9 differ by the site's shape, not by how it was built.** From
the Balance thread, the three that bite a rebuild and not a composer site:

- **Images** — the section above. A site whose components take imported images
  needs a path→import lookup that a plain-`<img>` site does not.
- **Sheet-sourced data.** Julia's sheet supplies meta, alt text, schema,
  internal links and routes. On Balance these live in separate JSON files
  applied in middleware, keyed by URL — they are not documents, so a rebuild
  has to decide whether they fold into Sanity or stay as files. A new client
  has the same sheet, so **this decision is not rebuild-only** and is still
  open for the composer path too.
- **More than one template generation.** Balance carries a legacy service-page
  template and a v2; a composer site has one set of pinned variants by
  construction.

And a gate, not a difference: **Balance has not reached content freeze**, so
phase 7 is unmet there. Nothing downstream of it is safe to start.

## The composer's advantage, which only exists if step 9 uses it

The component contracts already declare every content slot and its limits.
On a composer site the Sanity schema should be **generated from the contracts**,
not hand-written — so a client physically cannot type copy that breaks a
variant, because the limit in the Studio and the limit in the component come
from one declaration and cannot drift.

| contract slot | Sanity field |
|---|---|
| `text` + `max` | string, soft length warning at `max` |
| `richtext` | portable text |
| `link` | `{ label, href }`, label length warning |
| `image` + `ratio`, `minPx` | repo path via the thumbnail picker; `minPx` warns, never blocks |
| `repeater` + `of`, `min`, `max` | array of objects, nested as declared |
| `status`, `version` | not content — the build pins the component version |

Hand-writing that schema throws away the one thing the composer path has that
the others do not.

## Non-negotiables

- **Build before you commit.** `postbuild` rewrites `vercel.json`'s CSP hashes;
  committing without it ships a CSP that blocks the site's own scripts.
- **Prove a refactor changed nothing.** `scripts/dist-snapshot.cjs` — byte
  identical, or it is not a refactor.
- **A passing check is not proof until it has failed once.** Break it on
  purpose and watch it catch that, every time.
- **Photos stay in the repo.** Sanity bandwidth stays at zero.
- **Warn, never block, never drop.** A photo below its slot's size is flagged,
  not rejected.
- **One Sanity project per client.**
- **Commit and push only on Eli's explicit say-so**, batched.
- **Never paste a token where it can be read.** Project token in Eli's own
  terminal tab, deleted when the work is done.

## What is not built yet — the two joins

1. **Build file → Sanity export.** `scripts/sanity/export.mjs` hard-codes
   Balance's content modules. Its next version reads a per-site manifest; for a
   composer site that manifest is the build file. Until then, phase 8 on a
   composed site is manual.
2. **Contracts → Sanity schema.** Nothing generates schemas from
   `library/CONTRACT.md` yet. Without it, phase 9 is hand-transcription and the
   limits drift the first time a variant changes.

Also open, from the composer side: the **admission gate** (one command, yes/no,
blocking `approved`) — phase 2's gate is currently a person remembering. And
version *storage*: pinning detects drift but cannot yet serve an old version,
so "rebuild this site as it shipped" does not work.

## Decisions needed before a first real run

1. Where the Sanity scripts live for reuse — the scaffold template (new sites
   get them at creation), the library, or both.
2. One Sanity organisation for all client projects, and who owns the account.
3. Dataset access control per client.
4. **The image pipeline** (see "The image decision"). This gates the first
   client and gets more expensive the longer it waits.
5. Whether Julia's sheet data becomes Sanity documents or stays as files
   applied in middleware. Applies to composer sites too, not just rebuilds.
6. Which of the two joins above gets built first. **Recommendation: the
   contracts → schema generator**, because it is the only one that gets *better*
   with every variant added, and a manual seed is survivable once. Noted from
   the Balance thread: the per-site manifest is not wasted either way, because
   the rebuild path needs it regardless — Balance's exporter hard-codes
   Balance's modules.

## What is actually unproven, stated precisely

Artis proves site→Sanity (`studio/scripts/seed.mjs`) *and* Sanity→site. Balance
proves export and verification at scale. So the chain itself is not the risk —
**the unproven span is composer output feeding that chain**, and no rebuild can
prove it, because a rebuild has no build file. That is the one thing a first
composer client is actually testing.

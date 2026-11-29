# Sanity content pipeline: the standard way to make a site Sanity-ready

Proven end to end on Balance (2026-10-16). Implements the Phase 5.2 "seed the dataset" step of `MIGRATION-TO-LAUNCH-SOP.md` and the groundwork for 5.1, 5.3 and 5.5.
Every MAVAN site follows this. A site that was built from the composer follows the same steps; only step 2's source differs (see "Composer alignment").

## The rule that governs everything

**The code (or the composer's build file) stays the source of truth until the site is launched or its content is frozen. Sanity gets a one-way copy.**
Do not let a client edit in Sanity while copy is still being changed in code: the two will drift. The direction flips once, at content freeze.

**Nothing in this pipeline may change what the site builds.** Every step that touches the repo is proven with the build snapshot (step 0): the built site must stay byte-identical.

## Steps

| # | Step | Tool | Done when |
|---|---|---|---|
| 0 | **Safety net.** Build, then fingerprint every file in `dist/` and `vercel.json`. Prove the check works: two builds of one commit are identical; a one-word change flags exactly one file; revert returns to identical | `scripts/dist-snapshot.cjs save <name>` / `compare <a> <b>` | A baseline snapshot exists and the three proofs passed |
| 1 | **Audit the content.** Dump every content module and look for anything JSON cannot carry (functions, classes, circular references), duplicate ids, photos stored as URL strings, maps with keys that are not valid field names | `scripts/sanity/export.mjs` (it stops on unserializable values and reports the rest) | Zero unserializable values; every oddity listed in the report |
| 2 | **Export.** One document per content item, lift and shift: each document keeps the shape of the object it came from. Ids are `<type>.<slug>`; array items get stable `_key`s. Output goes to the git-ignored `.sanity-export/` | `node scripts/sanity/export.mjs` | `documents.ndjson`, `images-manifest.json`, `report.md` written |
| 3 | **Verify.** An independent script rebuilds what each document should contain from the source and compares. It must be shown to fail: change one character and drop one document, both must be caught | `node scripts/sanity/verify.mjs <dump.json>` | ALL MATCH, and both failure proofs shown |
| 4 | **Build must be unchanged.** Rebuild and compare to the step 0 baseline | `scripts/dist-snapshot.cjs compare` | IDENTICAL |
| 5 | **Scratch import.** Import into the client's own Sanity project, dataset `scratch`. Sample first (12 documents), check, then everything | `npx sanity dataset import <file> --dataset scratch --replace` | The count query matches the export report |
| 6 | **Check by count.** Query Sanity and compare to the report: documents per type, documents with photos, plus the known extras below | `npx sanity documents query "<GROQ>" --dataset scratch` | Every line matches |
| 7 | Schemas, Studio and the build-time read side (Phase 5.1, 5.3, 5.4) | built and in production on Artis (`prebuild` runs `scripts/fetch-sanity-content.mjs`, generated JSON is committed, Studio lives in `studio/`); not yet on Balance | A published edit reaches the built site |

## Images

**Default: photos stay in the repo** (Phase 5.5, settled 2026-09-14), so Sanity bandwidth stays at zero. In the export, each photo field holds the repo-relative path (`services/sculptra/hero.webp`), and `images-manifest.json` lists every photo (path, size, dimensions, folder tags, where it is used, and a `needsHires` flag).
That manifest is the catalog for the Studio thumbnail picker (open decision 3, option "image catalog/picker"): editors choose from thumbnails, and the field stores the path. Fields a client must upload themselves can use `--images sanity` for those fields.

**Quality rule: warn, never block, never drop.** A photo that is smaller than its slot needs is flagged `needsHires` in the manifest and may show a warning in the picker. It is still imported and still selectable. Sites keep their existing photos until better ones exist.

## Rules that came from Balance, so the next site does not repeat them

- **A photo can hide as a plain URL string.** Testimonial avatars were the URL of an imported image, not an image object, and the first export copied them as text. The exporter now detects these. Check the report's list of anything image-shaped that was not converted.
- **Sanity stores identical files once.** 602 photo files became 451 assets because 151 were byte-identical copies. Compare against the number of distinct files by content, not by path.
- **Every dataset has 12 system documents** (11 access groups and a retention record). A document count of N+12 is correct.
- **Maps with keys that are not valid field names** (for example URL slugs) cannot be stored; the exporter turns them into lists of `{ key, ... }` and reports where.
- **Lists that overlap in the source** (the same page in two content lists) are exported once, only if their content is identical; different content stops the export for a human to decide.
- **A passing check is not proof until it has failed once.** Run the sabotage test on every verifier.

## Running imports (accounts and tokens)

- **One Sanity project per client** (Phase 5). Balance test project: `titsxouw`, organisation `oyp5h87s3`, account `mavan.vercel@gmail.com`. Datasets: `production` (untouched) and `scratch`.
- The command-line login may show no project grant even when the browser shows the project. If so, create a **project API token** (Editor) in the project's API > Tokens page and set it only in Eli's own terminal tab (`$env:SANITY_AUTH_TOKEN = "..."`). Run the commands in that tab. **Never paste a token into a command line anyone else can read, and delete the token when the work is done.** On 2026-10-16 a mistyped paste printed the token on screen; it was deleted afterwards.
- A scripted run cannot use that terminal tab's environment from another tab, so imports are run by the person who set the token, and the output is read back from the screen.

## Composer alignment (the composer thread, MAVAN-HQ/example-work, `library/CONTRACT.md`)

The composer's component contract already declares each component's content slots. That makes those contracts the source for Sanity schemas on any site built from the composer:

| Composer slot | Sanity field |
|---|---|
| `text` (with `max`) | string, with a soft length warning at `max` |
| `richtext` | portable text (or a constrained HTML string, as Balance's blog does today) |
| `link` | object `{ label, href }` with a label length warning |
| `image` (with `ratio`, `minPx`) | repo path string chosen with the thumbnail picker; `minPx` becomes a warning, never a block |
| `repeater` (with `of`, `min`, `max`, nested `children`) | array of objects, nested as declared |
| `status`, `version` | not content; the build pins the component version |

Sites built from the composer follow steps 0 to 6 with one change: step 2 reads the composer's build file, not hand-written content modules, and the Sanity schema is generated from the contracts instead of hand-transcribed (step 7). Sites that predate the composer (Balance) use the content-module path above and move to contracts when they adopt the library.

## What is built and what is not

Built and proven on Balance: steps 0 to 6 (`scripts/dist-snapshot.cjs`, `scripts/sanity/export.mjs`, `scripts/sanity/verify.mjs`). Built and proven on Artis (read in its repo 2026-10-17): step 7, the schemas, the Studio and the outage-proof build-time fetch. The two have never run on the same site. Not built anywhere: the thumbnail picker component, and the generic form of the exporter (today it hard-codes Balance's content modules; the next version reads a per-site manifest listing each collection's source, type and id field, so a new site writes a manifest and no code).

## What Balance needs that Artis may not

- **A photo resolver on the read side.** Sanity returns repo paths; Balance's components expect imported images (`astro:assets`), so each data module needs a per-folder lookup from path to image, with the build snapshot as the gate. This is the work the "image keys" refactor was.
- **Julia's sheet data** (meta, alt text, schema, links, routes) lives in separate JSON files applied in middleware. Decide whether it folds into the documents or stays as files.
- **Two service-page types** (the legacy template and v2) until every page has moved to v2.
- **Content freeze has not happened**, so the one-way rule still applies.

## Open decisions for Eli

1. Where these scripts live for reuse: the scaffold template (new sites get them at creation) and/or the library.
2. One Sanity organisation for all clients' projects, and who owns the account.
3. Dataset access control per client (open decision 1 in the SOP) and the plan that supports it.

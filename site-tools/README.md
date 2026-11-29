# site-tools

Checks that run against any **built** MAVAN site (`dist/` after `npm run build`). Ported from HEKA's `tools/`, with every HEKA-specific path, URL and form route removed. They report only; none of them edits a site.

Every tool takes `--site <repo dir>` (default: the current folder) and reads `<repo>/dist`. The site URL comes from `site:` in `astro.config.mjs`.

| Tool | What it does | Needs |
|---|---|---|
| `check-links.mjs` | Every internal `href`/`src`/`srcset` resolves to a built file. Flags links that start with the site's own domain or any `*.vercel.app` (internal links must be page paths), and Google-search wrappers around an own URL. Exit 1 on any problem. | nothing |
| `seo-check.mjs` | The Semrush-style audit on the build: pages without exactly one H1, title and description length, duplicate titles, links with no anchor text, internal links that hit a `vercel.json` redirect, sitemap orphans, pages with one inbound link, low text-to-HTML ratio, images with no `alt` attribute. `--external` also checks every external link. `--strict` exits 1 if anything is flagged. | cheerio |
| `live-compare.mjs <url>` | Every built page against the same page on a deployed URL, byte for byte. Exit 1 if any differs or cannot be fetched. | network |
| `psi-all.mjs <url>` | PageSpeed Insights for every built page, worst of `--runs` (default 2). Exit 1 if any page is under 90. `--only=home,about`, `--strategy=desktop`, `--workers=4`. | network, key |
| `psi-one.mjs <url>` | One PageSpeed run with the detail needed to fix a page: LCP element and phases, slowest requests, biggest transfers, opportunities. `--until-slow` re-runs until a run scores under 88. | network, key |
| `style-snapshot.mjs` | A baseline diff. `<dist> <out.json>` serves the build and records a hash of the computed style of every element at 412px and 1280px for every page. `compare a.json b.json` names the page views that differ and how many elements. Optional `--form <selector> --form-path /contact/` fills and submits one form and records the field names posted. `--only /a/,/b/` limits pages. | Playwright |

The PageSpeed key is read from the file named in `PSI_KEY_FILE`, default `~/.claude/.pagespeed-key`. It is never printed.

## Typical uses
```
node site-tools/check-links.mjs --site ../my-site
node site-tools/seo-check.mjs --site ../my-site --strict
node site-tools/style-snapshot.mjs --site ../my-site before.json     # then change CSS or JS and rebuild
node site-tools/style-snapshot.mjs --site ../my-site after.json
node site-tools/style-snapshot.mjs compare before.json after.json    # exit 1 if the page changed
node site-tools/live-compare.mjs https://my-site.vercel.app --site ../my-site
node site-tools/psi-all.mjs https://my-site.vercel.app --site ../my-site --runs=3
```

## Where the libraries come from
`lib/resolve.cjs` finds `cheerio` and `playwright` in this order: the site repo's `node_modules`, mavan-tooling's own, `../migration-tools/node_modules`, then `QA_PLAYWRIGHT`. If none has it, the error lists every place it looked.

## Prove it before you trust a change
```
node site-tools/selftest.cjs
```
Builds a small fixture site in the temp folder and runs each tool against a clean copy (must exit 0) and a deliberately broken one (must exit 1): no H1, missing alt, duplicate titles, an orphan page, a dead link, a dead srcset entry, an absolute own-domain link, a `*.vercel.app` link, a changed page against a deploy, a deploy that 404s, an unreachable deploy, a CSS change between two snapshots, and a missing dist. The PageSpeed tools need the network, so only their refusal to run without a key (and that they never print one) is tested.

## Known limits
- `style-snapshot` captures no hover, focus or scroll-triggered styles, and a page with timer-driven script (a carousel, a clock) can differ between two runs of the same build. On HEKA's 96 page views, two runs of one build matched on 95. The compare output names the element that moved, so it is easy to tell noise from a real change. The `url(...)` values are stripped of the local server's address, otherwise every run would differ.
- `seo-check` counts the 404 page in "built pages" but does not hold it to the page rules. It needs a sitemap in `dist/` for the orphan checks and says so when there is none.
- `live-compare` is a byte-for-byte comparison, so a deploy that injects anything (analytics, a banner) will show every page as different.
- `psi-all` scores are lab scores that swing between runs. Judge by several runs.
- In Git Bash a leading `/` in an argument (such as `--form-path /contact/`) is rewritten to a Windows path. Set `MSYS_NO_PATHCONV=1` or use PowerShell. `style-snapshot` refuses a bad value with a message saying so.

## Not ported (HEKA-specific)
| Tool in `heka/tools/` | Why it stays there |
|---|---|
| `coverage.mjs` | Reads HEKA's Sanity document shape (`sanity-documents.json`, `{{tokens}}`, site chrome and business documents) to find text that editors cannot reach. The idea is reusable; the code is tied to one dataset layout. |
| `diff-against-export.mjs`, `diff-against-sheet.mjs`, `diff-sheet-tabs.mjs` | Compare the build with Julia's design export and sheets, which only HEKA has in that form. |
| `build-redirects.mjs` | Builds HEKA's `vercel.json` redirects from its sheet. |
| `optimize-images.mjs`, `make-gallery-sizes.mjs` | HEKA's image folder layout and a one-off JPEG policy. Sites with `astro:assets` do not need them. |

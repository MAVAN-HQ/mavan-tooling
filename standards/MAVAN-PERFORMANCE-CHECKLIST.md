# MAVAN PageSpeed checklist (mobile 90+)

From three sites: HEKA (all 48 pages 92-100, median 97, live), Balance (home 93-98 on a fast test machine) and Marylebone (median 95). Full write-ups from the other two are in `_inbox/performance-checklist/balance.md` and `marylebone.md`. Tag: **[HEKA]** measured here, **[B]** Balance, **[M]** Marylebone.

## The rule that saves the most time
Mobile PageSpeed is a main-thread and first-paint benchmark, not a byte counter. Read the LCP breakdown (time to first byte, load delay, load duration, **element render delay**) before touching bytes. When render delay dominates, bytes are not the problem. [M]

## Order to check on a new build
1. **Test the home page AND one page of every template, plus the embed-heavy page.** One shared hero bug hid across ~100 Balance pages because only the home page was tested. [B] Run every page once at the end (`tools/psi-all.mjs`, sequential or two at a time; four at once skewed HEKA's numbers).
2. **What is the LCP element, and when does it first paint?** Anything on screen at t=0 must be at its final opacity and transform in base CSS. A reveal animation (`opacity:0` then fade in) makes Chrome record the element only when it becomes visible: it delayed HEKA's hero text by 1.2 s however short the fade, and swung one unchanged page between 99 and the low 80s. Pin the base state of first-screen content, or remove the transition on the first section. [HEKA][M]
3. **Check `prefers-reduced-motion`.** Turning motion off must not turn content off (a sitewide `animation-duration: .01ms` snapped slides back to opacity 0). [M] HEKA passes: 0 hidden elements with reduced motion on.
4. **Fonts: self-host, preload only the 2-3 used above the fold, emit NO Google Fonts link.** HEKA loaded Google Fonts (a blocking stylesheet plus three files from another host) while the same files were self-hosted and preloaded; the hero heading waited for them. [HEKA][B]
5. **LCP image:** `loading="eager" fetchpriority="high"` with explicit width/height, fixed once in the shared hero component. [B]
6. **Third parties** (Cherry, Contentsquare, chat, heatmaps, GTM-adjacent): start at first interaction or ~6-25 s, not "after load". PageSpeed keeps measuring past the load event, so "after load" bought nothing. Conversion tags may defer the library but never the dataLayer queue; ask the client first which trackers may be deferred; after any tracker change confirm the event still reaches GA4. [HEKA][B][M]
7. **Video:** pick exactly ONE source in script (PageSpeed's phone run downloaded BOTH `<source>` files), start after load, honour Data Saver and reduced motion, phone cut. A `poster` attribute is fetched whatever `preload` says; if the poster is not the LCP use `data-poster`. IntersectionObserver `rootMargin` for video: 0. [HEKA][B][M]
8. **Embeds** (maps, Typeform, YouTube, booking, chat): load when near the screen or on click; `loading="lazy"` on an iframe does not stop the third party's JavaScript. HEKA's map moved Contact from 64 in slow runs to 96. [HEKA][B]
9. **CSS size.** Ship each page only the CSS it can use (Marylebone: 194 KB to 61 KB per page with `scripts/prune-css.js` as a build step). It breaks silently on (a) classes only JavaScript adds (`.is-in`, `.in`, `.open` ...: scrape them from the inline scripts and treat them as present everywhere) and (b) markup injected by Cherry/Boulevard if any of your rules style it. HEKA still ships 218-301 KB source (77 KB brotli) per page: the largest remaining lever. [M][HEKA]
10. **Images:** below-the-fold lazy; recompress gently (quality 85, kept only if 12% smaller); never harsher without a before/after at 100%. [HEKA]

## How to measure (and how not to be fooled)
- **Judge by 5+ fresh PageSpeed mobile runs, never one.** The score tracks the lab machine's CPU: the same Balance page scored 69 on a slow machine and 98 on a fast one. Log `lighthouseResult.environment.benchmarkIndex` per run (`tools/psi-all.mjs` and `tools/psi-one.mjs` print it) and flag low-benchmark runs instead of "fixing" the page. [B]
- **A page that swings 15 points on identical bytes is telling you it has no headroom or a timing dependency.** Reproduce it locally: Lighthouse mobile, 5-7 runs, one change at a time (`lh-multi.mjs` in migration-tools). HEKA's swing reproduced locally on a quiet server and was the fonts + fade. [HEKA][M]
- **Local servers do not compress; Vercel does.** Use local runs to compare changes against each other, and deployed PageSpeed for pass/fail. [B][HEKA]
- **Build the measurement before the fix.** Marylebone's confident diagnosis (defer the hero slides) was wrong and was reverted. Prove the check can fail: a CSS diff reported clean after a real rule was deleted. Disable infinite animations before any computed-style comparison. [M]
- **Seeing the SEO score:** an `X-Robots-Tag: noindex` scoped to `*.vercel.app` makes the preview's SEO score meaningless by design (HEKA 69). Do not "fix" it; it reads 100 on the real domain.

## PSI flags we hit: what it said, the real cause, where to look
| Flag / symptom | Real cause | Where to look |
|---|---|---|
| Score swings 99 ↔ low 80s on identical bytes | Hero text hidden by `.rv` reveal (`opacity:0` + fade) so LCP is recorded late (+1.2 s), plus the hero heading waiting on Google Fonts | `site-overrides.css` (`.js main > section:first-of-type .rv`), `Site.astro` head links; run `tools/psi-one.mjs` 5x and compare `benchmarkIndex` |
| "Render-blocking requests" / fonts.googleapis.com | Page emitted a Google Fonts link although the same fonts are self-hosted and preloaded | `Site.astro` (`page.headLinks` filter), 3 font preloads |
| LCP render delay large, bytes small | Reveal animation or late class on the first screen, not image weight | LCP breakdown in the report; `migration-tools/lcp-rv.mjs` |
| "Reduce unused JavaScript" (~420 KB) | Cherry financing widget loading on every page | `src/lib/defer.mjs` (`__hekaIdle` gate; `cherryNow` only on cherry-financing) |
| Home page big transfer / LCP | Hero video: both `<source>` files downloaded on phone, poster fetched anyway | `src/lib/lateHeroVideo.mjs` (one file chosen in script, `data-src`/`data-src-mobile`) |
| Contact page 64 in slow runs | Google Map iframe JavaScript loaded up front (lazy attribute does not stop it) | `src/lib/mapDefer.mjs`, IntersectionObserver `rootMargin` in `public/js/site-fixes.js` |
| "Reduce unused CSS" / 218-301 KB per page | Whole design stylesheet shipped to every page | Open item: port Marylebone `prune-css.js` (watch JS-added classes, Cherry/Boulevard markup) |
| "Image elements do not have explicit width and height" / oversized images | Missing dimensions or original-size photos | `studio/photosManifest.json` (width/height derived), `tools/optimize-images.mjs` (q85, only if 12% smaller) |
| Cherry page: console error, API 403 | Cherry domain allowlist; staging host not allowed | Judge only on the real domain after cutover |
| SEO 69 on staging | By design: `X-Robots-Tag: noindex` on `*.vercel.app` | Reads 100 on the real domain; do not fix |
| One run 20 points lower than the rest | Slow lab machine or 4 parallel API runs | `benchmarkIndex` in `tools/psi-all.mjs` output; use `--workers=2`; PSI API 429 means wait, not a regression |

Rule of thumb: reproduce locally with `lh-multi.mjs` (5-7 runs) before changing anything, change one thing at a time, and prove the check can fail.

## The ceiling nobody has solved
The page's own inline script (Marylebone 53 KB / 443 ms) is what separates 95 from 99. Bytes will not show it: read Lighthouse's main-thread treemap.

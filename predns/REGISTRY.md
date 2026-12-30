# MAVAN pre-DNS registry

Generated 2026-12-30. 537 entries. Each is a problem we have already hit. `node predns/predns.cjs --site <repo>` must pass before DNS. See README.md.

How each is checked: **auto** = script, **gate** = covered by an umbrella gate (PD-GATE-1 test-gates, 2 QA engine, 3 launch audit), **manual** = signed line in predns-signoff.json. "Hit again" counts repeats: a repeat means the check was too weak.

## seo (57)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-001 | blocker | astro.config site left as example.com or a preview domain | auto dist-forbid | post-build | Template-4 demo 2026-08-26 | 13 |
| PD-003 | blocker | Broken internal links, dead CTAs to unbuilt routes and missing fragment anchors | gate PD-GATE-3 | post-build | Ivory 2026-09-09 | 11 |
| PD-004 | blocker | Built pages with no inbound internal links (orphans) | manual | post-build | MAVAN-website 2026-08-14 | 17 |
| PD-005 | blocker | Built title or meta description differs from the SEO sheet | gate PD-GATE-1 | post-build | Unison Pro-Youth 2026-09-27 | 10 |
| PD-006 | blocker | Default og:image, share image or favicon points at a file that does not exist | manual | post-build | Template-1 2026-08-24 | 12 |
| PD-007 | blocker | Doorway or near-duplicate location pages for towns with no real office | manual | post-build | Aesthetic Pittsburgh 2026-09-15 | 6 |
| PD-008 | blocker | Duplicate titles or meta descriptions across pages | gate PD-GATE-3 | post-build | MyDentalTouch 2026-09-09 | 22 |
| PD-010 | blocker | google-site-verification meta tag dropped | manual | post-build | ReWind 2026-09-18 | 3 |
| PD-013 | blocker | Inner pages canonicalised to the homepage (or circular canonical) | auto dist-forbid | post-build | King Aesthetics 2026-09-17 | 2 |
| PD-017 | blocker | Meta description missing on pages (layout silently omits the tag) | gate PD-GATE-1 | post-build | MyDentalTouch 2026-09-10 | 6 |
| PD-022 | blocker | Page has zero or multiple visible H1 | gate PD-GATE-1 | post-build | Template-1 demo 2026-08-19 | 17 |
| PD-024 | blocker | Placeholder, coming-soon or unreviewed pages are indexable | manual | post-build | Emface NY 2026-09-15 | 7 |
| PD-025 | blocker | Production still serves X-Robots-Tag noindex after cutover | auto url-header | cutover | Reddy 2026-10-19 | 4 |
| PD-027 | blocker | robots.txt carries a wrong sitemap name or WordPress disallow | auto url-body | live | NovaGen 2026-09-20 | 2 |
| PD-028 | blocker | robots.txt, sitemap, 404 page or favicon missing (default Vercel 404) | gate PD-GATE-1 | post-build | Template-1 2026-08-24 | 15 |
| PD-030 | blocker | SearchAtlas OTTO script rewrites titles and meta in the browser | auto dist-forbid | post-build | Peace Love Tox 2026-09-16 | 1 |
| PD-032 | blocker | Sheet H1, slug, canonical overrides and per-project source authority not applied | manual | post-build | Unison Pro-Youth 2026-09-27 | 6 |
| PD-033 | blocker | Sitewide noindex meta or launch-blocker constant not flipped at cutover | auto url-body | cutover | Unison Pro-Youth 2026-09-27 | 7 |
| PD-034 | blocker | Staging preview is indexable (no host-conditioned noindex) | auto url-header | live | MyDentalTouch 2026-09-11 | 13 |
| PD-035 | blocker | Title or meta description describes a different page | manual | post-build | MyDentalTouch 2026-09-10 | 8 |
| PD-037 | blocker | Titles and meta descriptions fabricated, derived from body copy or reordered versus live | manual | post-build | ReWind 2026-09-19 | 9 |
| PD-506 | blocker | SearchAtlas OTTO edits on live not copied into the build (crawl blocks the script, so the rebuild holds the page before OTTO) | auto gate | post-build | Enlightened 2026-12-21 | 2 |
| PD-509 | blocker | JSON-LD node with person properties (jobTitle, honorificPrefix, alumniOf, worksFor) typed only as a business (Physician) | auto gate | post-build | Pittsburgh 2026-12-22 | 0 |
| PD-GATE-3 | blocker | Launch audit has no HIGH findings (scripts/diff/launch-audit.mjs) | auto gate | post-build | NewEra 2026-10 | 0 |
| PD-002 | high | Blog listing and article pages swapped at the wrong routes | manual | post-build | Unison Pro-Youth 2026-09-27 | 0 |
| PD-011 | high | Heading levels skipped or headings out of order | gate PD-GATE-2 | post-build | MAVAN agency site 2026-09-01 | 13 |
| PD-012 | high | Identical H1 text across pages, duplicate H2 on a page, or tagline used as H1 | manual | post-build | Template-1 demo 2026-08-19 | 3 |
| PD-015 | high | Legacy robots.txt AI-crawler allow-list not carried over | manual | post-build | NovaGen 2026-09-20 | 2 |
| PD-016 | high | Legacy Yoast robots meta and og:type/og:locale defaults not matched | manual | post-build | ReWind 2026-09-20 | 2 |
| PD-018 | high | Multi-line headings built from spans run together in textContent | auto dist-forbid | post-build | Unison Pro-Youth 2026-09-27 | 0 |
| PD-019 | high | noindex pages still listed in the sitemap | gate PD-GATE-3 | post-build | Unison Pro-Youth 2026-09-27 | 4 |
| PD-020 | high | og:image / twitter:image / JSON-LD image emitted as [object Object] or undefined | auto dist-forbid | post-build | template-1-demo 2026-08-19 | 0 |
| PD-021 | high | og:image forced onto every page or not matching the live per-page image | manual | post-build | Balance Aesthetic & Wellness 2026-09-17 | 6 |
| PD-026 | high | Relative or non-https canonical, og:url or og:image | auto dist-forbid | post-build | Balance Aesthetic & Wellness 2026-09-17 | 1 |
| PD-036 | high | Title or meta description length out of range | gate PD-GATE-3 | post-build | Template-1 demo 2026-08-19 | 3 |
| PD-038 | high | Trailing-slash form inconsistent between internal links, canonical and sitemap | manual | post-build | Exion NY 2026-09-15 | 1 |
| PD-039 | high | WordPress taxonomy or CPT archive URLs built as thin duplicate pages | manual | post-build | Balance Aesthetic & Wellness 2026-09-15 | 2 |
| PD-381 | high | Host-conditional robots.txt rewrite never fires: staging serves the production robots.txt (static file wins) | manual | post-build | MyDental 2026-12-07 | 0 |
| PD-437 | high | Link with no text and no image alt in the built HTML (aria-label or a JS-added label is not anchor text to crawlers) | auto gate | post-build | MyDental 2026-12-11 | 1 |
| PD-438 | high | Two indexable pages share one meta description (one page carries another page's description) | auto gate | post-build | MyDental 2026-12-11 | 0 |
| PD-448 | high | An older Vercel project or preview for the same site is still public and indexable | manual | cutover | MyDental 2026-12-11 | 0 |
| PD-452 | high | Near-duplicate titles or meta descriptions (differ only by punctuation, ® or filler words) | auto gate | post-build | MyWellness 2026-12-11 | 1 |
| PD-461 | high | Footer MAVAN credit (logo + marketing text) is not a follow link to mavan.agency | auto gate | post-build | MyDental 2026-12-11 | 2 |
| PD-469 | high | Container linked only by addon JS on live (data-premium-element-link / data-ha-element-link) built with no link | auto gate | post-build | NewEra 2026-12-12 | 0 |
| PD-009 | medium | Generic link text flagged by the Lighthouse link-text audit | manual | post-build | NovaGen Skin & Wellness 2026-09-20 | 1 |
| PD-014 | medium | Internal links hardcoded to the live-domain absolute URL | gate PD-GATE-3 | post-build | Balance Aesthetic & Wellness 2026-09-25 | 0 |
| PD-023 | medium | Paginated listing emits a duplicate /page/1/ route | auto dist-file | post-build | Balance Aesthetic & Wellness 2026-09-30 | 0 |
| PD-029 | medium | Same content duplicated across sister domains | manual | post-build | MyDentalTouch 2026-09-09 | 0 |
| PD-031 | medium | Share image absolute to the real domain 404s until DNS; scrape caches after cutover | manual | cutover | Balance Aesthetic & Wellness 2026-10-21 | 0 |
| PD-421 | medium | RSS feed URLs the original serves are missing, redirected or served with the wrong content type | manual | post-build | MyDental 2026-12-09 | 2 |
| PD-439 | medium | Indexable page with no meta description in the built HTML | auto gate | post-build | MyDental 2026-12-11 | 1 |
| PD-440 | medium | Title tag over 70 characters in the built HTML | auto gate | post-build | MyDental 2026-12-11 | 0 |
| PD-441 | medium | H1 text identical to the page title tag | auto gate | post-build | MyDental 2026-12-11 | 1 |
| PD-442 | medium | H1 ends with the site-name tail of the title tag (" / Brand"): a title tag printed as the heading | auto gate | post-build | MyDental 2026-12-11 | 0 |
| PD-488 | medium | Archive/blog list H1 prints the whole document title (H1 identical to <title>, brand tail included) | manual | post-build | Glow 2026-12-19 | 0 |
| PD-513 | medium | Post-launch site audit (Semrush) crawls the shop subdomain and floods the report | manual | live | Pittsburgh 2026-12-22 | 0 |
| PD-525 | medium | Live's Yoast sitemap addresses (/sitemap_index.xml, page-/post-sitemap.xml) 404 on the build | manual | post-build | Peace Love Tox 2026-12-23 | 0 |

## content (82)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-043 | blocker | AI-drafted or invented copy filling content gaps shipped without a flag and client approval | auto repo-forbid + manual | post-build | Zare 2026-09-29 | 3 |
| PD-046 | blocker | Before/after gallery permalinks and hubs render empty | manual | live | Balance 2026-09-15 | 14 |
| PD-049 | blocker | Business hours or rating differ across footer, schema, GBP and booking page | manual | live | Enlightened 2026-10-09 | 4 |
| PD-050 | blocker | Content parity gaps versus live: missing sections, trimmed paragraphs, footer columns, images, sticky bars | manual | live | Beyond The Needle 2026-09-19 | 9 |
| PD-053 | blocker | Core conversion, legal or about pages and blog posts render with chrome only | manual | live | MyDentalTouch 2026-09-11 | 5 |
| PD-055 | blocker | Dead href="#", empty or ?page_id= links in nav, footer, legal and card CTAs | gate PD-GATE-3 | post-build | MAVAN-website 2026-08-14 | 12 |
| PD-059 | blocker | Entity bleed from a sister brand, other device or city, or donor template | manual | live | Ivory 2026-09-07 | 16 |
| PD-068 | blocker | Held or confirm-with-practice content still present in the build | auto dist-forbid | post-build | Reddy 2026-10-20 | 3 |
| PD-073 | blocker | Invented sections, badges, buttons, FAQs or testimonials not present on the source | manual | live | Template-4 2026-08-25 | 13 |
| PD-079 | blocker | Lorem ipsum anywhere in the built HTML, visible or hidden | auto dist-forbid | post-build | Template-3/4 demos 2026-08-25 | 14 |
| PD-083 | blocker | Mislabeled or duplicated Figma frames and leftover headings built as distinct pages | manual | live | Artis 2026-09-02 | 4 |
| PD-085 | blocker | Placeholder and coming-soon pages indexable, in nav, or missing from the copy backlog | manual | live | Artis 2026-09-02 | 3 |
| PD-097 | blocker | Shop, cart, checkout and gift-card flows unwired | manual | live | Beyond The Needle 2026-09-20 | 3 |
| PD-103 | blocker | Truncated blog posts and missing trailing sections versus live | manual | live | Beyond The Needle 2026-09-19 | 2 |
| PD-105 | blocker | Visible bracket tokens, undefined, NaN or [object Object] in page text | gate PD-GATE-3 | post-build | Ivory 2026-09-08 | 8 |
| PD-413 | blocker | Post or page built with no body or a fraction of live's body (Elementor document detection); every structural gate passes | auto gate | post-build | Artistry 2026-12-09 | 2 |
| PD-462 | blocker | Rendered capture taken with page-rewriting third-party scripts running (call-tracking numbers, SEO rewrites saved as live content) | auto gate | post-build | NewEra 2026-12-12 | 2 |
| PD-508 | blocker | Nexcess Modify Master Domain rewrites the whole database (emails, doubled site URL) | manual | cutover | Pittsburgh 2026-12-21 | 0 |
| PD-526 | blocker | Live site edited after the capture: copy, images or pages changed mid-build | manual | live | Calla 2026-12-23 | 0 |
| PD-040 | high | Accordion, tab or carousel built with only the first item content | auto dist-forbid + manual | post-build | Zare 2026-09-26 | 0 |
| PD-044 | high | AI-generation leak phrases and editorial notes in copy | auto dist-forbid | post-build | Beyond The Needle 2026-09-18 | 3 |
| PD-045 | high | Automatic inline linking mislinks or over-links phrases | manual | live | ReWind 2026-09-20 | 1 |
| PD-047 | high | Bracket template tokens and scaffold artifacts in built HTML (meta, schema, alt, consent text) | auto dist-forbid | post-build | Template-1 2026-08-14 | 0 |
| PD-048 | high | Brand or business name inconsistent within copy | manual | post-build | Ivory 2026-09-08 | 2 |
| PD-051 | high | Copy pasted from a different page or treatment (wrong device, condition or section copy) | manual | live | My Wellness Studio 2026-09-09 | 5 |
| PD-052 | high | Copy taken from a wrong, stale or forbidden source | manual | post-build | Reddy 2026-10-19 | 1 |
| PD-056 | high | Double-encoded entities and mojibake visible in pages (&amp;amp;, Ã/â€ sequences) | auto dist-forbid | post-build | MyDentalTouch 2026-09-11 | 3 |
| PD-060 | high | Eyebrow, heading or big/small text swapped, dropped, recoloured or placed in the wrong section | manual | live | Template-3 duplicated WhyChooseUs heading 2026-08-23 | 3 |
| PD-061 | high | FAQ transcribed from JSON-LD FAQPage schema instead of the visible accordion | manual | live | NewEra 2026-09-20 | 1 |
| PD-063 | high | Figma mockup placeholder content built as real (repeated cards, checkerboard images) | manual | live | Balance 2026-09-24 | 1 |
| PD-069 | high | Homepage teaser cards hardcoded apart from detail-page data (dead slugs, disagreeing prices) | manual | live | Balance 2026-09-24 | 0 |
| PD-071 | high | Inline internal links flattened to plain text during extraction | manual | live | ReWind 2026-09-20 | 2 |
| PD-072 | high | Internal brief language leaked into public copy | auto dist-forbid | post-build | Reddy 2026-10-20 | 0 |
| PD-074 | high | Known placeholder and donor-template strings in visible text (filler reviewer, other client name, Role TBD) | auto dist-forbid | post-build | Ivory 2026-09-07 | 1 |
| PD-077 | high | Live content behind elementor-invisible scroll animation audited as empty | manual | live | NovaGen 2026-09-18 | 1 |
| PD-078 | high | Live-site defects reproduced instead of corrected (invalid JSON-LD, broken images, dangling anchors, empty pages) | manual | live | The Luxe MedSpa 2026-09-16 | 3 |
| PD-080 | high | Mega-menu panels empty or missing items present in live navigation | manual | live | Unison 2026-09-30 | 1 |
| PD-082 | high | Migrated body copy carries an old address contradicting the site NAP | manual | live | Unison 2026-09-27 | 0 |
| PD-086 | high | Prices and numeric claims inconsistent across pages | manual | live | Astra Culture 2026-09-16 | 2 |
| PD-089 | high | Real content hidden or stripped client-side on the live baseline | manual | live | ReWind 2026-09-16 | 3 |
| PD-091 | high | Removed service or product still offered in pages (Xeomin, discontinued service) | manual | live | Balance 2026-11-09 | 0 |
| PD-092 | high | Review feed shared with a sister practice or no clean review pool | manual | live | My Wellness Studio 2026-09-09 | 0 |
| PD-094 | high | Scraper silently extracts nothing when the markup variant differs (h3 vs h4, widget type) | manual | live | Zare 2026-09-29 | 1 |
| PD-095 | high | Sections built that are not actually visible on the Figma page | manual | live | Ivory 2026-09-07 | 0 |
| PD-104 | high | Typos in headings, eyebrows and copy carried from design or source | manual | live | Beyond The Needle 2026-09-18 | 9 |
| PD-106 | high | Wrong or extra phone number in content or schema | gate PD-GATE-3 | post-build | Balance 2026-09-25 | 0 |
| PD-370 | high | Empty FAQ answer: a question added twice leaves a blank item | auto dist-forbid | post-build | NewEra 2026-11-22 | 0 |
| PD-412 | high | Live site edited after the capture: the clone ships an old version of a page (stale hero, headings, schema) | manual | post-build | MyWellness 2026-12-08 | 0 |
| PD-415 | high | In-transit cleanup writes an external URL that does not exist (social handle 404) | manual | post-build | MyWellness 2026-12-09 | 0 |
| PD-422 | high | Copy that the original site's own script moves into a widget is lost on the rebuild | manual | post-build | Iorio 2026-12-09 | 0 |
| PD-446 | high | External CTA link ends somewhere else (retired booking vendor now shows its own sales site) | manual | post-build | MyDental 2026-12-11 | 0 |
| PD-463 | high | Elements live serves with an empty Elementor id (data-id="") dropped by the generator, with live's CSS on the bare .elementor-element- class | auto gate | post-build | NewEra 2026-12-12 | 2 |
| PD-503 | high | Live content changed after the capture (client edits live while the build waits for DNS) | manual | post-build | Pittsburgh 2026-12-19 2026-12-19 | 0 |
| PD-041 | medium | Address text is not a map link in contact panel and footer | manual | live | NovaGen 2026-09-19 | 0 |
| PD-042 | medium | Admin or session query strings in outbound links | auto dist-forbid | post-build | My Wellness Studio 2026-09-08 | 0 |
| PD-054 | medium | Cost or financing information missing on highest-value service pages | manual | live | Beyond The Needle 2026-09-16 | 1 |
| PD-057 | medium | Elementor mobile and desktop duplicate blocks produce duplicated links with wrong targets | manual | live | My Wellness Studio 2026-09-08 | 0 |
| PD-058 | medium | Emptied optional fields leave orphan headings, empty carousels or blank social icons | manual | post-build | Template-1..4 2026-09-08 | 0 |
| PD-062 | medium | Figma copy snapshot stale compared with the live site | manual | live | Balance 2026-09-30 | 0 |
| PD-064 | medium | Footer agency credit points to the wrong brand or domain | manual | post-build | Unison 2026-09-27 | 0 |
| PD-065 | medium | Gallery built with fewer items or wrong categories than the live gallery | manual | live | My Wellness Studio 2026-09-09 | 1 |
| PD-066 | medium | Hardcoded connective phrases and vertical-locked text in template components | manual | post-build | Template-3 2026-08-24 | 1 |
| PD-067 | medium | Hardcoded time-bound copy (quarter or year banners) that goes stale | manual | post-build | Artis 2026-09-02 | 1 |
| PD-070 | medium | HTML sitemap page derived from the nav tree instead of the live flat link list | manual | live | NovaGen 2026-09-19 | 0 |
| PD-075 | medium | Legacy WordPress artifact links inside ported post bodies | auto dist-forbid + manual | post-build | NovaGen 2026-09-20 | 1 |
| PD-076 | medium | Link text is an email or phone but the href is an anchor, hash or wrong target | manual | live | Unison 2026-09-27 | 0 |
| PD-081 | medium | Menu entries with no built page and hubs without descriptions | manual | post-build | LHP/Artis 2026-11-03 | 1 |
| PD-084 | medium | NAP typed into many documents instead of one settings source | manual | post-build | Balance 2026-10-26 | 0 |
| PD-087 | medium | Provider names, credentials and spelling inconsistent or unverified | manual | live | Luxe MedSpa 2026-09-16 | 1 |
| PD-088 | medium | Raw HTML tags shown as text or sibling paragraphs run together | auto dist-forbid | post-build | Zare 2026-09-28 | 0 |
| PD-090 | medium | Relative dates ("5 months ago") on reviews go stale | manual | live | Balance 2026-09-30 | 1 |
| PD-093 | medium | Same video id reused across unrelated pages on the source | manual | live | Balance 2026-10-02 | 0 |
| PD-096 | medium | Shared form component rendered on page types where the baseline has none | manual | live | ReWind 2026-09-19 | 0 |
| PD-098 | medium | Template-generated headings differ from live wording | manual | live | NewEra 2026-09-21 | 0 |
| PD-099 | medium | Text endpoints (llms.txt) without charset or with leaked placeholder entries | manual | live | NewEra 2026-09-20 | 1 |
| PD-100 | medium | Third-party review avatars hotlinked | auto dist-forbid | post-build | Balance 2026-09-30 | 0 |
| PD-101 | medium | Third-party widget snapshot (reviews, ratings) goes stale with no refresh | manual | cutover | Unison 2026-09-30 | 0 |
| PD-102 | medium | Treatment "Areas X Treats" section folded into the FAQ accordion | manual | live | Zare 2026-09-29 | 0 |
| PD-374 | medium | Filter chip counts, "All" count and hero totals typed into the design do not match the real cards | manual | post-build | NewEra 2026-11-22 | 0 |
| PD-425 | medium | Copy clean-up strips inline markup the original's CSS selects (bare span), so styled parts of a heading look the same as the rest | manual | post-build | Artistry 2026-12-09 | 0 |
| PD-454 | medium | Icon contradicts its link (phone icon on a gallery link) | auto gate | post-build | MyWellness 2026-12-11 | 0 |
| PD-481 | medium | Same Instagram post embedded twice on a page (the capture kept the original blockquote beside the rebuilt one) | auto dist-forbid | post-build | NewEra 2026-12-13 | 0 |

## redirects (19)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-107 | blocker | Canonical points at a redirecting, 404 or circular URL | manual | live | MAVAN-website 2026-09-10 | 7 |
| PD-109 | blocker | Internal links broken, built-but-unlinked, or nav/footer linking outside the built page set | gate PD-GATE-3 | post-build | Template-1 2026-08-17 | 7 |
| PD-110 | blocker | Internal links, images or form actions hard-coded to the staging host or a full URL | gate PD-GATE-3 | post-build | Artis (new build) 2026-11-03 | 0 |
| PD-111 | blocker | Live indexed URLs missing from the build, or built routes that differ from live/sheet slugs | manual | live | Emface NY 2026-09-15 | 15 |
| PD-112 | blocker | No branded custom 404 page | gate PD-GATE-1 | post-build | NewEra 2026-09-20 | 2 |
| PD-113 | blocker | No legacy redirect map, or redirects never tested live with and without trailing slash | manual | live | NovaGen Skin & Wellness 2026-09-20 | 13 |
| PD-115 | blocker | Trailing-slash convention differs from the live site | auto dist-forbid + manual | post-build | MAVAN-website 2026-09-10 | 5 |
| PD-499 | blocker | Redirect gate passes on a partial old-URL inventory (only URLs the crawl knows) | manual | post-build | Pittsburgh 2026-12-16 2026-12-19 | 3 |
| PD-507 | blocker | Shop subdomain .htaccess leak guard bounces every shop page (WordPress second pass) | manual | cutover | Pittsburgh 2026-12-21 | 0 |
| PD-116 | high | Weak redirect targets: temporary 302s, redirects to unbuilt pages, inconsistent www handling | manual | live | MyDentalTouch 2026-09-14 | 3 |
| PD-418 | high | Non-ASCII (emoji) legacy URLs redirect in one spelling only; other encodings 404 | manual | post-build | MyWellness 2026-12-09 | 0 |
| PD-511 | high | Shop kept on a subdomain: the shop host's root (logo / Home link) keeps visitors in the shop | manual | cutover | Pittsburgh 2026-12-22 | 0 |
| PD-527 | high | Old file-like address with a trailing slash (/x.asp/) lands on our fallback, not live's target, on Vercel | manual | live | Serenity 2026-12-23 | 0 |
| PD-108 | medium | Case-variant legacy URLs 404 on Vercel | manual | live | Zare Cosmetic Surgery 2026-10-08 | 1 |
| PD-114 | medium | Tracking or click-wrapper URLs carried into nav and links | auto dist-forbid | post-build | Marylebone 2026-10-30 | 0 |
| PD-379 | medium | Internal links point at URLs that vercel.json redirects (retired pages linked sitewide) | manual | post-build | Zare Cosmetic Surgery 2026-12-06 | 0 |
| PD-447 | medium | Old URL with search impressions 404s because live 404ed it too (parity kept the dead end) | manual | post-build | MyDental 2026-12-11 | 0 |
| PD-528 | medium | Vercel firewall denies .php addresses before redirects run, so old .php redirects never fire | manual | live | Calla 2026-12-23 | 0 |
| PD-531 | medium | WordPress date and author archive URLs 404 where live redirects them | manual | post-build | Bruce Wellness & Aesthetics 2026-12-28 | 0 |

## forms (27)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-117 | blocker | Captcha keys locked to registered domains break the form on vercel.app staging (Turnstile, reCAPTCHA) | manual | cutover | Balance 2026-10-01 | 1 |
| PD-118 | blocker | CSP form-action or connect-src blocks the form endpoint | manual | live | MyDentalTouch 2026-09-14 | 2 |
| PD-119 | blocker | E-commerce, WooCommerce and third-party booking embeds ported as visual-only | manual | live | Aesthetic Pittsburgh 2026-09-15 | 4 |
| PD-121 | blocker | Form endpoints still point at preview Zaps and test contacts left in the CRM at cutover | manual | cutover | Artistry Skin & Hormone 2026-10-11 | 1 |
| PD-122 | blocker | Form fields, consent checkboxes, labels and hidden fields differ from the live site | manual | live | Emface NY 2026-09-15 | 10 |
| PD-123 | blocker | Form success and thank-you states and destination pages deferred or unbuilt | manual | live | Unison Pro-Youth 2026-09-27 | 1 |
| PD-124 | blocker | Form with neither action nor method submits as GET and puts PII in the URL | auto dist-forbid | post-build | MAVAN-website 2026-09-08 | 7 |
| PD-125 | blocker | Forms submit nowhere or were never test-submitted (no action or handler, type=button, inputs without name, webhook unset) | manual | live | Template-1 2026-08-19 | 37 |
| PD-126 | blocker | Hook accepted is not delivered: Zap off, wrong field mapping, env var in wrong Vercel project, redeploy of old build | manual | live | Enlightened Medical 2026-10-11 | 1 |
| PD-431 | blocker | Shared spam guard never ported to a build that started before it: forms show a captcha nobody verifies | auto dist-forbid | post-build | Zare 2026-12-09 | 0 |
| PD-432 | blocker | Form reports success (thank-you page, analytics lead) even when the lead was not delivered | auto dist-forbid | post-build | Artistry 2026-12-09 | 2 |
| PD-460 | blocker | One Turnstile token verified by two endpoints (every form submit errors) | auto gate | post-build | MyWellness 2026-12-11 | 1 |
| PD-483 | blocker | Email sender display name with a comma not quoted (mail relay refuses every form email) | auto gate | post-build | Dr. Chow 2026-12-19 | 0 |
| PD-510 | blocker | WooCommerce PayPal Payments webhook still points at the old site address after a domain change | manual | cutover | Pittsburgh 2026-12-22 | 0 |
| PD-533 | blocker | Turnstile widget hostnames and secret not matching the site (forms silently refuse every lead) | manual | live | BTN 2026-12-30 | 0 |
| PD-120 | high | Form API endpoint path versus trailingSlash config unverified on Vercel | manual | live | Enlightened Medical 2026-10-11 | 1 |
| PD-129 | high | Select placeholder option has no empty value, so the placeholder text is submitted | auto dist-forbid | post-build | Marylebone 2026-10-30 | 0 |
| PD-130 | high | Spam controls refuse autofill or hide the honeypot with display:none | manual | live | MyDentalTouch 2026-09-14 | 1 |
| PD-384 | high | Form email sender domain not verified in the new mail relay (live forced the From via WP Mail SMTP) | manual | post-build | MyWellness 2026-12-07 | 0 |
| PD-402 | high | A form's promised deliverable (ebook, guide, PDF, coupon) is hosted on the old site and dies at DNS | manual | post-build | Zare 2026-12-08 | 1 |
| PD-436 | high | Same-named forms wired as one | manual | post-build | Artistry 2026-12-10 | 0 |
| PD-484 | high | Typed text in a form field unreadable (kit input colour faint on a dark form) | auto gate | post-build | Dr. Chow 2026-12-19 | 0 |
| PD-493 | high | Same-site forms email different inboxes (per-form To/From/Reply-To not carried) | manual | post-build | Glow 2026-12-19 | 0 |
| PD-127 | medium | Phone input uses type=number | auto dist-forbid | post-build | NovaGen Skin & Wellness 2026-09-19 | 0 |
| PD-128 | medium | Select dropdown stays placeholder-gray after a real option is chosen | manual | post-build | Unison Pro-Youth 2026-09-30 | 0 |
| PD-131 | medium | Webhook URL hardcoded in client-side source | auto repo-forbid | post-build | MyDentalTouch 2026-09-14 | 0 |
| PD-385 | medium | Form hidden on every device rebuilt and left submittable (bots double-submit leads) | manual | post-build | MyWellness 2026-12-07 | 0 |

## tracking (12)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-133 | blocker | Call-tracking (DNI) numbers and placeholder phones baked into scraped content, schema or tel links | gate PD-GATE-3 | post-build | Viva Vitality 2026-09-16 | 16 |
| PD-134 | blocker | GTM triggers built against the old Elementor DOM are dead, or an empty container is mistaken for coverage | manual | live | FAB Face & Body 2026-09-30 | 4 |
| PD-135 | blocker | No analytics or tag manager present in the build (GTM, GA4, Hotjar, Contentsquare) | gate PD-GATE-3 + manual | post-build | Template-1 2026-08-19 | 12 |
| PD-137 | blocker | tel: hrefs malformed (spaces, parentheses, missing digits) instead of digits-only | auto dist-forbid | post-build | WellnessMD Clinic 2026-09-16 | 4 |
| PD-138 | blocker | Trackers fire on every host (staging, preview) and double-count at cutover | manual | live | FAB Face & Body 2026-09-30 | 6 |
| PD-132 | high | Call-tracker install order, CSP hosts and domain registration | manual | cutover | Flourish Counseling 2026-09-16 | 3 |
| PD-136 | high | Placeholder phone numbers left in visible copy | auto dist-forbid | post-build | Exomind NY 2026-09-15 | 0 |
| PD-139 | high | Tracking and consent decisions deferred (owner, lead actions, cookie banner) | manual | cutover | Zare Cosmetic Surgery 2026-10-09 | 2 |
| PD-435 | high | An empty pattern in config matches everything: every in-place form fires the e-book/lead analytics event | auto dist-forbid | post-build | Artistry 2026-12-10 | 0 |
| PD-445 | medium | Vercel Web Analytics not installed | auto dist-require | post-build | MyDental 2026-12-11 | 0 |
| PD-523 | medium | A third-party script live loads on every page is missing from the build although FOR-ELI says kept | manual | post-build | Peace Love Tox 2026-12-23 | 0 |
| PD-529 | medium | GTM noscript iframe missing after <body> (script-only GTM loader) | auto dist-forbid | post-build | Bruce Wellness & Aesthetics 2026-12-28 | 0 |

## legal-privacy (15)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-140 | blocker | Consent checkbox missing or generic submit label on forms | manual | post-build | Beyond The Needle 2026-09-19 | 2 |
| PD-141 | blocker | Credential, regulated-drug and factual claim errors in copy | manual | post-build | My Wellness Studio 2026-09-08 | 5 |
| PD-143 | blocker | Gallery images not confirmed as the practice's own consented patients | manual | post-build | Beyond The Needle 2026-09-18 | 4 |
| PD-146 | blocker | Patient names or PHI in public image filenames, slugs or testimonials | manual | post-build | MyDentalTouch 2026-09-09 | 6 |
| PD-147 | blocker | Privacy, Terms or HIPAA pages missing, shell, unlinked, or wrong for the industry | manual | post-build | MAVAN-website 2026-08-14 | 8 |
| PD-150 | blocker | Session replay and trackers run with no consent decision or input masking on health sites | manual | live | Balance 2026-09-15 | 6 |
| PD-152 | blocker | Unsubstantiated superlatives and rankings in titles, H1s, slugs and schema; doorway location sets | auto dist-forbid + manual | post-build | MyDentalTouch 2026-09-09 | 12 |
| PD-153 | blocker | Unverified 'Medically reviewed by' or named-provider claim in a shared template | manual | post-build | ReWind 2026-09-20 | 0 |
| PD-144 | high | Legacy WordPress leftovers: wrong og:site_name and exposed REST usernames | manual | post-build | MyDentalTouch 2026-09-17 | 0 |
| PD-145 | high | Paid, trial or unlicensed fonts used on the production domain | manual | post-build | Artis 2026-09-02 | 3 |
| PD-148 | high | Regulated financing widget faked or financing page missing | manual | post-build | Balance 2026-10-01 | 0 |
| PD-151 | high | Unsourced ratings, aggregateRating and testimonial claims | manual | post-build | MAVAN-website 2026-09-10 | 5 |
| PD-142 | medium | Free-text intake field on a medical form invites PHI | manual | post-build | Unison Pro-Youth 2026-09-30 | 0 |
| PD-149 | medium | Sensitive before/after imagery on prominent previews with no age gate | manual | post-build | Zare Cosmetic Surgery 2026-10-07 | 0 |
| PD-386 | medium | Financing links or widgets carry another practice's merchant account (Cherry slug, CareCredit sitecode) | manual | post-build | MyWellness 2026-12-07 | 0 |

## security-headers (16)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-154 | blocker | Compromised WordPress baseline: injected gambling/spam links carried toward migration | auto dist-forbid + manual | post-build | Astra Culture 2026-09-15 | 0 |
| PD-155 | blocker | Content-Security-Policy header missing on the deployed site | auto url-header | live | Template-1 2026-08-19 | 5 |
| PD-157 | blocker | CSP allowlist blocks embeds, trackers, fonts or widget hosts (invisible in local dev) | gate PD-GATE-2 | live | Template-1 2026-08-19 | 14 |
| PD-158 | blocker | CSP script hashes stale because inline script or JSON-LD changed without a full build | gate PD-GATE-4 | post-build | Template-1 2026-08-19 | 9 |
| PD-156 | high | Credentials left in design-file dev annotations or handoff notes | manual | post-build | Unison Pro-Youth 2026-09-26 | 0 |
| PD-160 | high | HSTS differs from the baseline or is undocumented for the real domain | manual | cutover | MyDentalTouch 2026-09-10 | 2 |
| PD-162 | high | Referrer-Policy header missing or empty (console error: failed to set referrer policy value) | auto url-header | live | ReWind 2026-09-16 | 6 |
| PD-163 | high | vercel.json contains a non-schema key (_comment) that fails Vercel config validation | auto repo-forbid | post-build | Balance 2026-09 | 2 |
| PD-164 | high | vercel.json never created (no CSP or security headers shipped) | manual | post-build | Template-1 2026-08-19 | 1 |
| PD-165 | high | WordPress baseline exposes user enumeration, generator meta and shared agency admin names | manual | live | MyDentalTouch 2026-09-17 | 2 |
| PD-166 | high | X-Content-Type-Options header missing on the deployed site | auto url-header | live | Template-1 2026-08-19 | 4 |
| PD-167 | high | X-Frame-Options header missing on the deployed site | auto url-header | live | Template-1 2026-08-19 | 4 |
| PD-375 | high | CSP frame-src missing or hand-added: embeds and widget frames blank, origin dropped on next build | manual | live | Marylebone 2026-11-29 | 0 |
| PD-376 | high | Inline event handlers blocked by CSP (no hash, no unsafe-hashes) | manual | live | Heka 2026-11-29 | 0 |
| PD-159 | medium | generate-csp hashes application/ld+json blocks, exploding the script-src hash list | manual | post-build | NovaGen 2026-09-19 | 1 |
| PD-161 | medium | Malformed CSP token: host glued to a sha256 hash with no space | auto repo-forbid | post-build | FAB 2026-09-30 | 1 |

## images-media (32)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-171 | blocker | Hotlinked or inappropriate third-party images (another client's logo, off-brand or unlicensed stock) | manual | post-build | Template-1 2026-08-17 | 2 |
| PD-174 | blocker | Images soft or pixelated: loaded file smaller than the drawn size at device pixel ratio | gate PD-GATE-2 | live | MAVAN-website 2026-09-01 | 7 |
| PD-180 | blocker | Real photos served from public/ or via .src at full source resolution (astro:assets pipeline bypassed) | manual | post-build | Template-1 2026-08-19 | 4 |
| PD-181 | blocker | Referenced images missing from the build (default og:image, favicon, scaffold paths) | auto gate + manual | post-build | MAVAN-website 2026-09-08 | 7 |
| PD-186 | blocker | Wrong or duplicated photo used on unrelated pages or slots | manual | post-build | NovaGen 2026-09-18 | 7 |
| PD-168 | high | Figma bulk asset download truncates or reorders images (missing or swapped photos) | manual | post-build | Balance 2026-09-24 | 1 |
| PD-169 | high | Figma static screenshots of embeds or videos shipped as images | manual | post-build | Balance 2026-09-30 | 0 |
| PD-170 | high | Hero images differ from live: CSS-background heroes missed, wrong asset, infographic used as hero | manual | post-build | NewEra 2026-09-21 | 1 |
| PD-173 | high | Images distorted: HTML width/height attributes or object-fit:fill beat the intended aspect ratio | gate PD-GATE-2 | live | Template-1 2026-08-19 | 2 |
| PD-176 | high | Percentage-width crop images silently clamped by global img max-width:100% | gate PD-GATE-2 | live | Local Home Pro 2026-09-23 | 3 |
| PD-177 | high | Photo framing wrong: heads or signage cropped, designed crop lost below desktop, dead pre-crop, double crop | manual | live | Template-1 2026-08-18 | 6 |
| PD-184 | high | Videos and PDFs still hosted on WordPress uploads or not carried over; unplayable .mov | auto dist-forbid + manual | post-build | Zare Cosmetic Surgery 2026-10-06 | 0 |
| PD-371 | high | Design stand-in photo shipped in a card or section (grey IMAGE PLACEHOLDER tile) | auto dist-forbid | post-build | NewEra 2026-11-22 | 0 |
| PD-372 | high | The same photo shown twice on one page (author portrait, consultation band, FAQ side photo) | auto gate | post-build | NewEra 2026-11-22 | 0 |
| PD-382 | high | Old /wp-content/uploads image URLs die at cutover (Google Images, backlinks, old emails) | manual | cutover | MyDental 2026-12-07 | 0 |
| PD-383 | high | Old WordPress upload image URLs (/wp-content/uploads/ and -WxH variants) dead after cutover | auto gate + manual | post-build | MyWellness 2026-12-07 | 1 |
| PD-419 | high | Images referenced by relative upload URLs in custom CSS are never fetched (icons/backgrounds silently blank) | auto dist-forbid | post-build | MyDental 2026-12-09 | 0 |
| PD-423 | high | Images served from Elementor's custom-size crop folder (uploads/elementor/thumbs) are dropped: widgets render with no image | manual | post-build | Artistry 2026-12-09 | 1 |
| PD-428 | high | CSS image referenced by a root-relative or custom-CSS URL never captured; the build replaces it with none (icons/masks vanish) | manual | post-build | Artistry 2026-12-09 | 1 |
| PD-517 | high | Copy or widget settings link to the old host's temporary domain (GoDaddy myftpupload, WP Engine, Nexcess temp) | auto dist-forbid | post-build | Peace Love Tox 2026-12-22 | 0 |
| PD-172 | medium | Icons redrawn by eye or vendor icon font shipped instead of extracting glyph outlines | manual | post-build | Quantum 2026-10-04 | 0 |
| PD-175 | medium | Live og:image is a tiny logomark, not a real share image | manual | live | Zare Cosmetic Surgery 2026-09-30 | 0 |
| PD-178 | medium | Photographs rendered as CSS background-image (no alt, lazy, srcset or intrinsic size) | manual | post-build | Aesthetic Pittsburgh 2026-09-16 | 1 |
| PD-179 | medium | Placeholder-service or stock-hosting image URLs shipped in production pages | auto dist-forbid | post-build | Template-1 2026-08-17 | 1 |
| PD-182 | medium | Scraper saved the wrong WordPress image variant (-WxH thumbnail or stripped -eNNN suffix) | auto dist-file + manual | post-build | Zare Cosmetic Surgery 2026-10-06 | 1 |
| PD-183 | medium | Solid-colour or blank placeholder images and baked-in black letterbox bars shipped | manual | post-build | Artis 2026-09-03 | 1 |
| PD-185 | medium | Wrong light/dark variant of a logo or badge for its background | manual | post-build | FAB 2026-09-30 | 0 |
| PD-408 | medium | URL or filename regex cuts at \s and drops files whose names contain a non-breaking space (macOS screenshots) | manual | post-build | MyWellness 2026-12-08 | 0 |
| PD-416 | medium | Image capture fetches JSON-escaped upload URLs literally (\u00ae in a file name) and reports real images as failed | manual | post-build | Artistry 2026-12-09 | 0 |
| PD-457 | medium | Background/hero video too low in bitrate for its size (grainy) | auto gate | post-build | MyWellness 2026-12-11 | 0 |
| PD-471 | medium | Zero-byte file in the build (an upload live serves as an empty 200 saved as an image) | auto gate | post-build | Dr. Chow 2026-12-12 | 0 |
| PD-522 | medium | Old .avif WordPress upload URLs not served at their old address (legacy-uploads and check-uploads skip avif) | auto repo-forbid | post-build | Peace Love Tox 2026-12-23 | 0 |

## layout-visual (87)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-197 | blocker | Figma-driven build deviates from the design (approximated or invented copy, wrong backgrounds, dropped decorative elements, static grid instead of carousel) | manual | post-build | Artis 2026-09-04 | 1 |
| PD-198 | blocker | Fixed aspect-ratio, fixed-height or overflow:hidden containers clip longer real content | manual | post-build | MyWellnessStudio 2026-09-09 | 2 |
| PD-209 | blocker | Height-dependent collisions: absolute/pinned element inside a vh-sized container overlaps content at short viewports | manual | post-build | Marylebone 2026-10-31 | 1 |
| PD-210 | blocker | Hero heading, breadcrumb or H1 tucked under the fixed/sticky header or announcement bar | manual | post-build | Artis 2026-09-03 | 4 |
| PD-211 | blocker | Hero or section background image, overlay or shape missing (including on mobile and phone tint) | manual | post-build | Template-1 2026-08-17 | 3 |
| PD-223 | blocker | Page-level horizontal overflow at mobile/tablet widths (viewport-exceeding elements) | gate PD-GATE-2 | post-build | Template-1 2026-08-16 | 12 |
| PD-226 | blocker | Placeholder image hosts left in the build (placehold.co, picsum and similar) | auto dist-forbid | post-build | Template-3 2026-08-24 | 1 |
| PD-GATE-2 | blocker | QA engine finds no layout or runtime faults (qa/run.cjs) | auto gate | post-build | Marylebone 2026-11 | 0 |
| PD-188 | high | Astro scoped CSS rule silently never matches (class passed to a child component, specificity inflation, injected HTML) | manual | post-build | mavan-site 2026-08-14 | 11 |
| PD-189 | high | Booking dock, sticky bar or chat widget covers footer links or overlaps the mobile bar | manual | post-build | Beyond The Needle 2026-09-19 | 2 |
| PD-190 | high | Brand fonts missing or substituted (licensed font absent, wrong font on shared Button) | manual | post-build | ReWind Medical Solutions 2026-09-18 | 3 |
| PD-191 | high | Browser-native underline shows through custom link, CTA and button styling | manual | post-build | Balance 2026-09-24 | 2 |
| PD-192 | high | Container width, gutter, column gaps and hero ratio differ from design numbers | manual | post-build | MAVAN agency site 2026-08-27 | 4 |
| PD-193 | high | CSS custom property used but never defined; bespoke button duplicates the shared Button | manual | post-build | Template-1 2026-08-16 | 0 |
| PD-194 | high | Desktop-only affordances ship with no tablet/mobile equivalent (hidden TOC, fixed desktop type, absolute pixel-canvas sections) | manual | post-build | Artis 2026-09-03 | 2 |
| PD-195 | high | Duplicated blocks, cards and testimonials rendered twice or more | manual | post-build | Emface NY 2026-09-15 | 6 |
| PD-199 | high | Fixed px flex-basis (Figma photo width or row-context shared class) crushes the text column or pins tile height | manual | post-build | Zare Cosmetic Surgery 2026-09-30 | 1 |
| PD-200 | high | Fluid type wrong between sampled widths (curve-fit clamp, flat sizes, hard-coded component sizes) | manual | post-build | Ivory 2026-09-08 | 9 |
| PD-202 | high | Framed photo gets wrong aspect ratio because aspect-ratio sits on the Astro Image/img instead of a wrapper | manual | post-build | template-1-demo 2026-08-19 | 0 |
| PD-203 | high | Gallery or index page built with invented filter/Load More/dropdown UI or fewer items than live | manual | post-build | My Wellness Studio 2026-09-09 | 3 |
| PD-204 | high | Global heading colour rule turns dark-background headings invisible | manual | post-build | NovaGen Skin & Wellness 2026-09-20 | 0 |
| PD-207 | high | Header/footer/nav structure differs from live (missing mega-menu depth, wrong footer columns) | manual | post-build | NovaGen Skin & Wellness 2026-09-19 | 4 |
| PD-208 | high | Heading letter-spacing and line-height wrong (Figma literal negative tracking, line-height below font size, body line-height inherited by headings) | manual | post-build | Template-3 2026-08-24 | 1 |
| PD-212 | high | Hero sized with fixed px or unbounded aspect-ratio instead of the viewport, wrong at other widths and heights | manual | post-build | NovaGen Skin & Wellness 2026-09-20 | 4 |
| PD-213 | high | In-page anchors and skip-link targets land under the fixed header (no scroll-margin-top) | manual | post-build | Ivory 2026-09-09 | 2 |
| PD-214 | high | Interactive embed box keeps a static-screenshot aspect-ratio and collapses on mobile | manual | post-build | Balance 2026-09-30 | 0 |
| PD-218 | high | Mobile menu broken or unreachable items | manual | post-build | Marylebone 2026-11-02 | 0 |
| PD-220 | high | Nav dropdowns/flyouts open off-screen at in-between widths (1000-1300px) | auto gate + manual | post-build | NovaGen Skin & Wellness 2026-09-20 | 4 |
| PD-222 | high | No sitewide breakpoint standard (475/767/900/901 cutoffs, px vs rem) | manual | post-build | Template-4 2026-08-26 | 2 |
| PD-227 | high | Scaffold/template defaults ship another client brand (palette, filled pill buttons, display-font CTAs, dark theme, hero placeholder) | manual | post-build | NewEra Medical Aesthetics 2026-09-18 | 4 |
| PD-228 | high | scrollbar-gutter stable both-edges leaves a body-colour sliver on full-bleed sections | auto repo-forbid | post-build | Balance 2026-09-30 | 0 |
| PD-230 | high | Section theme, background, heading colour and text-align differ from reference (light vs dark bands, per-section alignment, hero alignment) | manual | post-build | Artis 2026-09-03 | 4 |
| PD-231 | high | Shared component change or prop verified on one page only (image side swapped, block reappears where live hides it) | manual | post-build | NewEra Medical Aesthetics 2026-09-20 | 1 |
| PD-232 | high | Silent CSS failures: [hidden] overridden by display rule, animation without @keyframes, inherited colour, unbalanced stylesheet | manual | post-build | NewEra Medical Aesthetics 2026-09-19 | 6 |
| PD-233 | high | Wrong UI pattern for a section (paginated vs full list, accordion vs grid, bento vs equal tiles, nav depth) | manual | post-build | NewEra Medical Aesthetics 2026-09-19 | 4 |
| PD-380 | high | Carousel slide grows to its longest word (flex min-width:auto) where the original slider fixes every slide width | manual | post-build | Zare Cosmetic Surgery 2026-12-06 | 1 |
| PD-390 | high | Selector translation flattens :where()/:is() and changes specificity (child defaults beat the child's own settings) | manual | post-build | MyWellness 2026-12-07 | 0 |
| PD-392 | high | Pages outside the page builder (plugin/CPT templates) copied without their classes, wrappers or body classes | manual | post-build | MyWellness 2026-12-07 | 0 |
| PD-398 | high | Page H1 sits under (or jammed against) the transparent header | manual | post-build | Zare 2026-12-08 | 1 |
| PD-400 | high | Comparison tables cut off on phones | manual | post-build | Zare 2026-12-08 | 0 |
| PD-409 | high | Widget layout/effect classes dropped by the class keep-list while page CSS still targets them | manual | post-build | MyWellness 2026-12-08 | 0 |
| PD-433 | high | Source CSS with an unfilled control placeholder ({{VALUE}}) loses the whole rule in the clone (widget renders unstyled) | manual | post-build | MyWellness 2026-12-09 | 0 |
| PD-434 | high | Selector rename widens a rule from one widget type to every widget (type class -> generic widget class) | manual | post-build | MyWellness 2026-12-09 | 1 |
| PD-443 | high | Framework layer rule outranks page CSS (.ec > *:not(.eci) not wrapped in :where) | auto repo-forbid | post-build | MyDental 2026-12-11 | 0 |
| PD-444 | high | Live framework or plugin CSS updated after the capture with no HTML change (text-only drift checks miss it) | manual | post-build | MyDental 2026-12-11 | 0 |
| PD-465 | high | Widget rendered through the generic fallback renderer (class-stripped, unstyled, no behaviour) | auto dist-forbid | post-build | NewEra 2026-12-12 | 1 |
| PD-467 | high | Shared carousel/page code hard-codes one kit's breakpoint instead of reading the build's bp | auto repo-forbid | post-build | NewEra 2026-12-12 | 1 |
| PD-468 | high | Sticky header spacer without the element's own margins (every page sits lower than live after load) | manual | post-build | NewEra 2026-12-12 | 0 |
| PD-475 | high | Element live makes sticky is not sticky on the build (sticky widgets never ported, only containers) | auto gate | post-build | Glow 2026-12-13 | 0 |
| PD-476 | high | Entrance animation plays on a device where live turns it off (per-device animation 'none' ignored) | auto gate | post-build | Glow 2026-12-13 | 0 |
| PD-478 | high | Page links an Elementor post-<id>.css the capture lacks (a page added after the CSS fetch builds unstyled) | auto gate | post-build | Glow 2026-12-13 | 0 |
| PD-479 | high | Body classes live's CSS keys rules on are dropped (page-<slug>, wp-embed-responsive): every rule scoped to them is inert | auto gate | post-build | Dr. Chow 2026-12-13 | 0 |
| PD-500 | high | Mega-menu panel narrower than live or category hover dead (translator dropped container rules; ported script looks for renamed classes) | manual | post-build | Pittsburgh 2026-12-16 2026-12-19 | 0 |
| PD-515 | high | Demoting a duplicate H1 to H2 restyles it (global h2 type style) | manual | post-build | Pittsburgh 2026-12-22 | 0 |
| PD-519 | high | Top-level section wider than the screen at tablet (Elementor's top-level max-width cap not ported) | manual | post-build | PeaceLoveTox 2026-12-22 | 0 |
| PD-535 | high | Store skin built for the classic WooCommerce checkout squeezes Elementor's checkout widget into one column | manual | cutover | BTN 2026-12-30 | 0 |
| PD-187 | medium | Absolutely positioned element over-constrained (all insets plus width/height) so it never reaches the edge | manual | post-build | Artis 2026-09-04 | 0 |
| PD-196 | medium | Empty sticky TOC sidebar renders for short posts | manual | post-build | Unison Pro-Youth 2026-09-27 | 0 |
| PD-201 | medium | Form inputs under 16px trigger iOS auto-zoom on focus | manual | post-build | Reddy 2026-10-31 | 0 |
| PD-205 | medium | Gradient-clipped heading descenders cut off by tight line-height | manual | post-build | MAVAN agency site 2026-09-01 | 0 |
| PD-206 | medium | Header or footer hidden by a sheet row or rule | gate PD-GATE-1 | post-build | NewEra Medical Aesthetics 2026-11 | 0 |
| PD-215 | medium | Layout fix prompted by a QA tool moved pages away from live reference height | manual | post-build | Enlightened Medical 2026-11-06 | 0 |
| PD-216 | medium | Migrated photo frame without a crop leaves a white strip | manual | post-build | Unison Pro-Youth 2026-09-27 | 0 |
| PD-217 | medium | Mobile gutter zeroed by padding shorthand on a gutter/inner class | manual | post-build | Local Home Pro 2026-09-23 | 0 |
| PD-219 | medium | Mobile overscroll flash (html/body without background-color) | manual | live | MAVAN-website 2026-08-14 | 0 |
| PD-221 | medium | Nav logo has no height constraint and overflows the header | manual | post-build | FAB Face & Body 2026-09-30 | 0 |
| PD-224 | medium | Percentage crop images (>100%) clamped by global img{max-width:100%} | gate PD-GATE-2 | post-build | Local Home Pro 2026-09-23 | 0 |
| PD-225 | medium | Photo stretched by object-fit:fill (aspect distortion) | gate PD-GATE-2 | post-build | Zare Cosmetic Surgery 2026-10-06 | 0 |
| PD-229 | medium | Section order differs from live (intro, address/map, treatments, CTA placement) | manual | post-build | NovaGen Skin & Wellness 2026-09-19 | 0 |
| PD-388 | medium | Elementor per-device widths (elementor-sm-N / elementor-md-N) dropped, so phone/tablet layouts stack full width | manual | post-build | MyWellness 2026-12-07 | 0 |
| PD-391 | medium | Server-rendered state classes dropped with their module CSS (elementor-motion-effects-element: rotated fixed elements pivot wrongly) | manual | post-build | MyWellness 2026-12-07 | 1 |
| PD-393 | medium | Plugin widget empty/error states unstyled (base CSS keep-filter too narrow) | manual | post-build | MyWellness 2026-12-07 | 0 |
| PD-397 | medium | Card grids stretch every card to the tallest one / declare empty rows | manual | post-build | Zare 2026-12-08 | 1 |
| PD-399 | medium | Decorative frame / buttons drawn against the wrong box or the wrong background | manual | post-build | Zare 2026-12-08 | 1 |
| PD-404 | medium | Text runs to the very edge of the screen on phones | manual | post-build | parity build 2026-12-08 | 0 |
| PD-410 | medium | Transform applied to the widget child as well as the widget (double rotation) in container-less markup | manual | post-build | MyWellness 2026-12-08 | 0 |
| PD-411 | medium | WordPress block CSS for post-body blocks (tables) missing; block classes stripped from copy | manual | post-build | MyWellness 2026-12-08 | 1 |
| PD-424 | medium | Widgets printed from the original's markup miss the build's renamed button classes; page button styles never apply | auto gate + manual | post-build | Artistry 2026-12-09 | 5 |
| PD-429 | medium | Layout set by the original's widget JavaScript at runtime (inline styles, fit classes) missing on the clone | manual | post-build | Artistry 2026-12-09 | 0 |
| PD-430 | medium | Markup translated to the build's own classes drops the original's ARIA attributes that site CSS selects on | manual | post-build | Artistry 2026-12-09 | 0 |
| PD-477 | medium | Nested-tab titles lose live's icon or inner markup (title read as plain text) | auto gate | post-build | Glow 2026-12-13 | 1 |
| PD-489 | medium | Inline reCAPTCHA v3 row dropped from a ported form (everything below it sits higher than live) | manual | post-build | Glow 2026-12-19 | 0 |
| PD-490 | medium | Ported YouTube iframe stand-in ignores a fixed numeric height (Shorts boxes shorter than live) | manual | post-build | Glow 2026-12-19 | 0 |
| PD-491 | medium | Instagram embeds wider than live (embed max-width lost) | manual | post-build | Glow 2026-12-19 | 1 |
| PD-492 | medium | Icon-list extractor turns nested list items into extra empty link items (list taller than live) | manual | post-build | Glow 2026-12-19 | 0 |
| PD-495 | medium | Widget stylesheet that live loads only on some pages ported onto every page | manual | post-build | Enlightened 2026-12-19 | 1 |
| PD-504 | medium | Open accordion panel border drawn in the wrong colour (starter :where() rule loses to the container rule) | manual | post-build | Pittsburgh 2026-12-19 2026-12-19 | 0 |

## interaction (46)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-237 | blocker | Booking CTAs are dead #book-now links until the vendor widget script is installed | manual | live | Balance 2026-10-01 | 0 |
| PD-243 | blocker | Dead '#' links and anchors that point at nothing | gate PD-GATE-3 | post-build | MAVAN-website 2026-08-14 | 6 |
| PD-244 | blocker | Desktop hover and focus-within transform overrides the mobile reset so tapped submenus render off the left edge | manual | post-build | Zare Cosmetic Surgery 2026-10-07 | 0 |
| PD-247 | blocker | Fixed or sticky header not reproduced, so dependent offsets are wrong | manual | live | ReWind 2026-09-21 | 2 |
| PD-250 | blocker | Live interactive behavior missing from the build (video, carousel, popup, tabs, accordion, hover reveal, scroll effects) | manual | live | Ivory 2026-09-08 | 16 |
| PD-251 | blocker | Nav items without href and placeholder config URLs (booking, social, email) left in siteData | manual | post-build | Emsella NYC 2026-09-15 | 3 |
| PD-252 | blocker | No mobile hamburger menu: full nav wraps and overlays the hero on phones | manual | post-build | Zare Cosmetic Surgery 2026-09-29 | 0 |
| PD-260 | blocker | Third-party widgets and WordPress-plugin features never inventoried, so they vanish at cutover | manual | live | NovaGen 2026-09-18 | 12 |
| PD-449 | blocker | Page scrolls itself to the footer after the visitor stops (sticky script vs scroll anchoring) | auto gate | post-build | MyWellness 2026-12-11 | 0 |
| PD-234 | high | [hidden] attribute overridden by a class display rule so a modal or panel never hides | manual | post-build | NovaGen Skin & Wellness 2026-09-19 | 1 |
| PD-235 | high | Accordion collapsed panel still takes height (padding on the collapsing element) | manual | post-build | Artis 2026-09-02 | 1 |
| PD-239 | high | Console errors and third-party widget 404s on page load | gate PD-GATE-2 | live | MyDentalTouch 2026-09-11 | 2 |
| PD-240 | high | Contact map embed pins a raw address instead of the business place, or a map the live page lacks | manual | live | Template-1 2026-08-16 | 2 |
| PD-241 | high | Controls that look functional but are inert (filter pills, tabs, arrows) or a carousel with no controls | manual | post-build | MAVAN-website 2026-08-14 | 1 |
| PD-248 | high | In-page anchor links land under the fixed header or cut off the target heading | manual | post-build | Template-1 2026-08-16 | 3 |
| PD-254 | high | Scroll container traps catch the mouse wheel (overflow-y hidden track, self-scrolling wrapper) | gate PD-GATE-2 | post-build | Artis 2026-11-03 | 1 |
| PD-255 | high | Scroll-spy and scroll geometry implemented ad hoc per component | manual | post-build | mavan component library 2026-10-15 | 0 |
| PD-258 | high | Static screenshots standing in for interactive embeds (quiz, video, popup) | manual | live | Balance 2026-09-30 | 0 |
| PD-259 | high | Third-party embeds that do not play (Instagram posts, Cherry widget, booking links) | manual | live | Enlightened Medical 2026-11 | 1 |
| PD-373 | high | Jump-to bar / on-this-page list does not mark the section being read, or marks the wrong one (desktop and phone) | manual | post-build | NewEra 2026-11-22 | 1 |
| PD-405 | high | Vendor embed drawn with document.write never renders when its script is deferred (trust seals, badges) | manual | post-build | MyWellness 2026-12-08 | 0 |
| PD-406 | high | Icon component renders nothing for an unknown icon name (empty close buttons, arrows) | manual | post-build | MyWellness 2026-12-08 | 2 |
| PD-407 | high | Sticky element ignores per-device offsets and keeps its margin when stuck (pinned in the wrong place) | manual | post-build | MyWellness 2026-12-08 | 0 |
| PD-426 | high | Interactive state copied from a crawled render: accordions ship open where the original shows them collapsed | manual | post-build | Artistry 2026-12-09 | 0 |
| PD-450 | high | In-page menu click lands off its section, or on nothing | auto gate | post-build | MyWellness 2026-12-11 | 0 |
| PD-451 | high | Menu #links whose section is not on the page (hidden or visible) | auto gate | post-build | MyWellness 2026-12-11 | 0 |
| PD-464 | high | Served html-widget script needs jQuery on a page that loads none (throws on the static site) | auto gate | post-build | NewEra 2026-12-12 | 1 |
| PD-472 | high | Link to a #fragment whose target id is not on the built page (element ids dropped by the generator) | auto gate | post-build | Dr. Chow 2026-12-12 | 0 |
| PD-501 | high | Ported live script queries a class the build renames (script runs, finds nothing, feature silently dead) | manual | post-build | Pittsburgh 2026-12-16 2026-12-19 | 0 |
| PD-505 | high | Sticky container inside a closed popup pinned at width 0 (popup opens with a collapsed bar) | manual | post-build | Enlightened 2026-12-19 2026-12-20 | 0 |
| PD-236 | medium | Background hero video via YouTube iframe (play icon flash, IFrame API loop, wrong source channel, CSP) | manual | live | My Wellness Studio 2026-09-09 | 0 |
| PD-238 | medium | Carousel loop reset depends on transitionend and never fires in hidden tabs or reduced motion | manual | post-build | Zare Cosmetic Surgery 2026-09-30 | 0 |
| PD-242 | medium | CSS grid align-items stretch grows a closed accordion neighbour when one item opens | manual | post-build | NewEra Medical Aesthetics 2026-09-22 | 0 |
| PD-245 | medium | External links missing target=_blank and dead rating badge | manual | live | ReWind 2026-09-20 | 0 |
| PD-246 | medium | Fixed mobile-only sticky Call/Book/Results bar missing | manual | live | NovaGen Skin & Wellness 2026-09-19 | 0 |
| PD-249 | medium | IntersectionObserver rootMargin given in rem or em | auto repo-forbid | post-build | MyDentalTouch 2026-09-11 | 0 |
| PD-253 | medium | Popup fires on every page load with no dismissal suppression | manual | live | Balance 2026-10-02 | 0 |
| PD-256 | medium | Show-first-slide :first-child CSS fallback keeps slide 0 visible after JS takes over | manual | post-build | NewEra Medical Aesthetics 2026-09-20 | 0 |
| PD-257 | medium | Sitewide search icon and popup missing on the static rebuild | manual | live | NovaGen Skin & Wellness 2026-09-19 | 0 |
| PD-470 | medium | Carousel or gallery slide links to the bare image file where live opens the lightbox | auto gate | post-build | NewEra 2026-12-12 | 0 |
| PD-480 | medium | Html-widget JSON-LD (or another data script) executed as JavaScript by the deferred-script loader | auto gate | post-build | NewEra 2026-12-13 | 0 |
| PD-496 | medium | Carousel stand-in never locks: all slides fit yet arrows stay active (live faded and inert) | manual | post-build | Enlightened 2026-12-19 | 0 |
| PD-497 | medium | Button's own open-in-new-tab dropped on internal links | manual | post-build | Enlightened 2026-12-19 | 1 |
| PD-498 | medium | Scheduled popup keeps showing after its live end date (static build not rebuilt that day) | manual | post-build | Enlightened 2026-12-19 | 0 |
| PD-520 | medium | Desktop flyout closes on a diagonal pointer path (no SmartMenus show delay on sibling switch) | manual | post-build | PeaceLoveTox 2026-12-22 | 0 |
| PD-521 | medium | Phone menu height cap taken from the toggle, once, at open (runs past the screen or cuts items) | manual | post-build | PeaceLoveTox 2026-12-22 | 0 |

## a11y (16)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-263 | blocker | Colour contrast failures (brand tokens, ghost text, one token reused across backgrounds) | manual | post-build | Template-1 2026-08-18 | 15 |
| PD-264 | blocker | Content images with empty or missing alt text | manual | post-build | Template-1 2026-08-19 | 13 |
| PD-261 | high | Alt text wrong for the image (sheet mismatch, filename collisions, guessed or boilerplate alt) | manual | post-build | Unison Pro-Youth 2026-09-27 | 2 |
| PD-262 | high | ARIA misuse (aria-hidden with focusable children, invalid aria-selected on buttons, label-in-name mismatch, broken ARIA id, bad tablist roles) | manual | post-build | MAVAN-website 2026-09-10 | 6 |
| PD-265 | high | Focus outline removed with no visible replacement | manual | post-build | Marylebone 2026-10-31 | 1 |
| PD-268 | high | Interactive targets under 24px at mobile (consent checkbox, social icons, carousel dots, pagination) | gate PD-GATE-2 | post-build | NovaGen Skin & Wellness 2026-09-20 | 1 |
| PD-269 | high | Nested opacity multiplies and drops text contrast below WCAG | manual | post-build | FAB Face & Body 2026-09-30 | 1 |
| PD-270 | high | Page has no main landmark | auto dist-require | post-build | MAVAN-website 2026-09-10 | 3 |
| PD-271 | high | Skip link missing or its target id does not exist | auto dist-require | post-build | Emsculpt Neo San Diego 2026-09-15 | 5 |
| PD-378 | high | iframe with no title attribute (maps, video, embeds copied from page-builder HTML widgets) | auto dist-forbid | post-build | Zare Cosmetic Surgery 2026-12-06 | 1 |
| PD-414 | high | Desktop nav dropdown reopens right after Esc (focus-to-open handler) | manual | post-build | MyWellness 2026-12-09 | 2 |
| PD-453 | high | Popup close X invisible against its panel | auto gate | post-build | MyWellness 2026-12-11 | 2 |
| PD-266 | medium | Form fields without an associated label | manual | post-build | MAVAN-website 2026-09-10 | 0 |
| PD-267 | medium | Heading levels skip (shared component hard-codes the tag) | gate PD-GATE-2 | post-build | NewEra Medical Aesthetics 2026-09-21 | 0 |
| PD-466 | medium | Attribute value carries raw < or > (entities decoded by the HTML parser, never re-escaped) | auto dist-forbid | post-build | NewEra 2026-12-12 | 1 |
| PD-494 | medium | Site-logo link loses its aria-label (accessible name changes from live) | manual | post-build | Glow 2026-12-19 | 2 |

## performance (21)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-275 | blocker | Fonts shipped as uncompressed TTF/OTF instead of subset WOFF2 | auto dist-file | post-build | Artistry 2026-09-15 | 2 |
| PD-276 | blocker | Heavy third-party iframe has a real src at parse time (hidden modal, below-fold embed) instead of click-to-load | auto dist-forbid + manual | post-build | NewEra 2026-09-18 | 5 |
| PD-277 | blocker | Image service quality left at q=100 on optimized images | auto dist-forbid | post-build | Template-1 2026-08-19 | 3 |
| PD-279 | blocker | LCP hero image has fetchpriority high together with loading lazy (Astro Image defaults to lazy) | auto dist-forbid + manual | post-build | Template-1 2026-08-19 | 4 |
| PD-281 | blocker | PageSpeed not measured on the deployed URL per template (single run, homepage only, CLS and third-party regressions unseen) | manual | live | NewEra 2026-09-16 | 10 |
| PD-272 | high | Above-the-fold font not preloaded, or preload commented out or pointing at a stale filename (font-swap CLS) | auto gate + manual | post-build | MAVAN-website 2026-09-01 | 6 |
| PD-274 | high | Fonts loaded from Google Fonts CDN instead of self-hosted woff2 | auto dist-forbid | post-build | Balance 2026-09-30 | 2 |
| PD-280 | high | Oversized image files shipped (originals over 350KB, raw logo/badge PNGs at source resolution) | gate PD-GATE-3 | post-build | MyDentalTouch 2026-09-10 | 5 |
| PD-282 | high | Performance config change (inlineStylesheets, fetchpriority) shipped without deployed before/after measurement | manual | live | Template-1 2026-08-20 | 3 |
| PD-283 | high | Repo or build weight out of control (unoptimized source images and videos committed, build output near the deploy limit) | manual | post-build | MyDentalTouch 2026-09-10 | 3 |
| PD-284 | high | Self-hosted source video far too large to serve as-is | manual | post-build | NewEra 2026-09-22 | 1 |
| PD-403 | high | A third-party widget fills an empty box after load and pushes the page down (layout shift) | manual | post-build | parity build 2026-12-08 | 1 |
| PD-420 | high | Page builder's lazy-load background rule not ported: every section background downloads at page open (slow mobile LCP) | manual | post-build | MyDental 2026-12-09 | 1 |
| PD-485 | high | Bitmap inlined as base64 inside an inline SVG (logo files that are PNGs wrapped in <svg>) | auto dist-forbid | post-build | Glow 2026-12-19 | 0 |
| PD-273 | medium | Brand fonts referenced by family name but never self-hosted (fallback stack only) | manual | live | Unison Pro-Youth 2026-09-27 | 0 |
| PD-278 | medium | Internal team names in CSS/JS comments served to visitors; whole-site CSS shipped to every page | auto dist-forbid + manual | post-build | Marylebone 2026-10-31 | 2 |
| PD-285 | medium | Static assets lack long-lived cache headers | manual | live | Dr. Chow Rejuvenation 2026-10-09 | 2 |
| PD-389 | medium | Site-wide CSS inlined into every page (inlineStylesheets 'always': ~300 KB repeated in all pages) | manual | post-build | MyDental 2026-12-07 | 1 |
| PD-486 | medium | Mailchimp embed stylesheet render-blocking on every page (for a popup hidden at load) | auto dist-forbid | post-build | Glow 2026-12-19 | 0 |
| PD-524 | medium | Background slideshow first slide is the phone LCP but is not preloaded (and ships 1920px to phones) | manual | post-build | Peace Love Tox 2026-12-23 | 0 |
| PD-530 | medium | One CSS rule repeated hundreds of times inlined into a page (Elementor custom CSS appended per save) | auto dist-forbid | post-build | Bruce Wellness & Aesthetics 2026-12-28 | 0 |

## build-hygiene (32)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-288 | blocker | Build is a DOM clone carrying WordPress, Elementor and Yoast residue | auto dist-forbid | post-build | Emsella 2026-09-15 | 1 |
| PD-291 | blocker | Design tokens undefined or bypassed in components | manual | post-build | Balance 2026-09-25 | 2 |
| PD-299 | blocker | Production build command fails on a clean checkout | gate PD-GATE-4 | post-build | mydental (Jesse) candidate test project 2026-09-09 | 5 |
| PD-302 | blocker | Scripted bulk edits corrupt content or source | manual | post-build | NewEra 2026-09-20 | 3 |
| PD-304 | blocker | Staging, localhost or old-domain host leaks into built output | gate PD-GATE-1 | post-build | MyDentalTouch 2026-09-10 | 0 |
| PD-306 | blocker | vercel.json contains a _comment key that Vercel rejects | auto repo-forbid | post-build | FAB Face & Body 2026-09-27 | 1 |
| PD-309 | blocker | WordPress hotlinks and artifacts left in build (wp-content, wp-json, ?page_id) | auto dist-forbid | post-build | MyDentalTouch 2026-09-14 | 2 |
| PD-GATE-1 | blocker | Site regression gates pass (scripts/test-gates.mjs) | auto gate | post-build | Balance 2026-10 | 0 |
| PD-GATE-4 | blocker | Committed code builds from a clean checkout and CSP hashes are current (clean-build.cjs) | auto gate | post-build | Artis 2026-09 | 0 |
| PD-287 | high | astro check reports errors or syntax breaks after scripted edits | auto gate | post-build | NewEra 2026-09-21 | 1 |
| PD-289 | high | Component library not used so components diverge from the shared versions | manual | post-build | Template-4 2026-08-25 | 4 |
| PD-292 | high | Favicon left as Astro starter icon, missing or not the client's | manual | post-build | MAVAN-website 2026-09-08 | 7 |
| PD-293 | high | Fluid-type clamp() token unit error collapses sizes to the mobile minimum on desktop | manual | live | Unison Pro-Youth 2026-09-26 | 0 |
| PD-294 | high | Full-URL internal links instead of page paths | gate PD-GATE-3 | post-build | Ivory 2026-11-03 | 2 |
| PD-295 | high | Hand-rolled duplicates of shared primitives (button, heading, card) | manual | post-build | Template-1 2026-08-16 | 1 |
| PD-300 | high | Repo bloated by scrape cache or raw design exports committed to git | manual | post-build | MyDentalTouch 2026-09-11 | 1 |
| PD-301 | high | Scaffold sample-service route shipped | auto dist-file | post-build | Template-1 2026-08-19 | 3 |
| PD-303 | high | Shared component variant declared but not rendered so data is silently dropped | manual | post-build | Balance 2026-09-24 | 0 |
| PD-305 | high | Unreferenced donor components, assets and dead data left in repo | manual | post-build | Template-3 2026-09-08 | 8 |
| PD-307 | high | vercel.json missing so CSP and security headers silently skipped | gate PD-GATE-3 | post-build | ReWind Medical Solutions 2026-09-20 | 0 |
| PD-308 | high | Vulnerable dependencies inherited from the template | auto gate | post-build | My Wellness Studio 2026-09-08 | 1 |
| PD-395 | high | Build pipeline hides a failed step (pipe without pipefail) and ships partially regenerated content | auto repo-forbid | post-build | MyWellness 2026-12-07 | 1 |
| PD-455 | high | Build cache keyed on file times or never pruned (deploys slow and inconsistent) | auto gate | post-build | MyWellness 2026-12-11 | 0 |
| PD-502 | high | Element carries the same attribute twice (the captured one, first, wins over the build's own) | auto dist-forbid | post-build | Pittsburgh 2026-12-16 2026-12-19 | 0 |
| PD-512 | high | Elementor Pro licence shows 'Mismatch' after the WordPress site address changes | manual | cutover | Pittsburgh 2026-12-22 | 0 |
| PD-514 | high | Edited _tools/site.cjs but the build still uses the old values (site-emit not run) | manual | post-build | Pittsburgh 2026-12-22 | 0 |
| PD-286 | medium | Animation names a @keyframes that does not exist | manual | post-build | Marylebone 2026-10-30 | 1 |
| PD-290 | medium | CSS minifier silently drops or rewrites design CSS | manual | post-build | mavan-new 2026-11-02 | 0 |
| PD-296 | medium | Importer "Needs design" placeholders or debug routes shipped | auto dist-forbid | post-build | MyDentalTouch 2026-09-11 | 0 |
| PD-298 | medium | Multi-token CSS custom property spliced into a shorthand | manual | live | NewEra Medical Aesthetics 2026-09-22 | 0 |
| PD-473 | medium | Shared tool hard-codes another build's values (fonts list) instead of reading site.cjs; starter never run on a clean copy | auto repo-forbid | post-build | NewEra 2026-12-12 | 0 |
| PD-474 | medium | Tool object literal defines the same key twice (the first rule silently ignored) | manual | post-build | Dr. Chow 2026-12-12 | 0 |

## cms-sanity (8)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-310 | blocker | CMS dataset reshaped while the reader code is uncommitted | manual | post-build | Marylebone 2026-11-01 | 2 |
| PD-312 | blocker | Publish webhook created early or bulk writes fire one deploy per document | manual | live | Balance 2026-10-16 | 2 |
| PD-317 | blocker | Scratch dataset populated but production dataset empty at cutover | manual | live | Balance 2026-10-25 | 0 |
| PD-313 | high | Sanity image refs and alt text lost, detached or duplicated across export, conversion and build | manual | post-build | Balance 2026-10-16 | 2 |
| PD-315 | high | Sanity reader has no soft-fail or document-count floor | manual | post-build | Reddy 2026-11-01 | 1 |
| PD-316 | high | Sanity webhook points at the preview host and is not repointed to the production domain | manual | cutover | Balance 2026-11-01 | 1 |
| PD-311 | medium | CMS-driven routes not derived from documents, so new items render href='#' or orphan pages | manual | post-build | Marylebone 2026-10-31 | 0 |
| PD-314 | medium | Sanity page H1 and meta stored in two places with dead fallback copies | manual | post-build | Balance 2026-10-25 | 0 |

## dns-infra (11)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-318 | blocker | Cutover verification not run after DNS | auto url-header + manual | cutover | Reddy 2026-10-31 | 3 |
| PD-319 | blocker | DNS records, mail and sibling-host records not recorded or preserved at cutover | manual | cutover | MyDentalTouch 2026-09-10 | 8 |
| PD-320 | blocker | E-commerce or WooCommerce shop not wired on the static site | manual | live | Beyond The Needle 2026-09-13 | 3 |
| PD-323 | blocker | Staging deployment behind Vercel Authentication blocks PageSpeed, Googlebot and QA | auto url-status | live | Unison Pro-Youth 2026-09-30 | 2 |
| PD-324 | blocker | Vercel project not connected to the repo, deploy not triggered, or wrong owner | manual | live | Template-1 2026-08-17 | 3 |
| PD-456 | blocker | Apex A owned by the registrar's website firewall (DNS editor refuses the change) | auto gate | live | MyWellness 2026-12-11 | 1 |
| PD-518 | blocker | No Vercel Firewall country block: China/Singapore bot sessions inflate GA | manual | live | Dr. Chow / My Wellness (Julia 2026-12-22) 2026-12-22 | 0 |
| PD-532 | blocker | Shop option A on GoDaddy Managed WordPress: .htaccess is ignored, so the leak guard never runs | manual | cutover | BTN 2026-12-30 | 0 |
| PD-321 | high | HTTP-to-HTTPS redirect and www certificate not verified on the production domain | manual | cutover | Emsella NYC 2026-09-15 | 0 |
| PD-322 | high | Old or duplicate host left public and indexable | manual | cutover | Balance 2026-10-20 | 1 |
| PD-325 | high | WAF or host security layer blocks Googlebot | manual | cutover | Enlightened Medical 2026-09-16 | 1 |

## schema-structured-data (13)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-326 | blocker | aggregateRating or SearchAction asserted but not verifiable | manual | post-build | Balance Aesthetic & Wellness 2026-09-15 | 10 |
| PD-329 | blocker | FAQPage schema does not match the visible FAQ | manual | post-build | MyDentalTouch 2026-09-11 | 10 |
| PD-330 | blocker | JSON-LD copied from another page or pointing at the old domain | manual | post-build | LI Medical Aesthetics 2026-09-16 | 4 |
| PD-331 | blocker | JSON-LD telephone, email or hours do not match the visible NAP | manual | post-build | MyDentalTouch 2026-09-11 | 15 |
| PD-327 | high | Business email and social profiles empty so schema sameAs and footer links are blank | manual | post-build | Balance Aesthetic & Wellness 2026-09-25 | 1 |
| PD-328 | high | Duplicate or conflicting JSON-LD business entities and keyword-stuffed schema | manual | post-build | Glow Medical Tulsa 2026-09-15 | 8 |
| PD-332 | high | Migration drops baseline JSON-LD fields (email, hasMap, sameAs entries, description, slogan) | manual | post-build | MyDentalTouch 2026-09-09 | 1 |
| PD-333 | high | Schema types not wired per page template, or wrong business @type | manual | post-build | Ageless Aesthetics 2026-09-16 | 5 |
| PD-334 | high | Schema URL fields do not resolve to built routes or local assets | manual | post-build | NovaGen Skin & Wellness 2026-09-20 | 3 |
| PD-335 | high | Structured data absent or malformed on pages | gate PD-GATE-3 | post-build | MAVAN-website 2026-09-10 | 5 |
| PD-401 | high | Schema hasMap/sameAs Google Maps CID opens an empty map, not the practice's Google Business Profile | manual | post-build | Artistry 2026-12-08 | 0 |
| PD-377 | medium | BreadcrumbList schema differs from the visible breadcrumb trail | manual | post-build | Marylebone 2026-11-29 | 0 |
| PD-487 | medium | Business JSON-LD node with an @id but no name or address (validators flag LocalBusiness invalid) | auto gate + manual | post-build | Glow 2026-12-19 | 3 |

## process (43)

| ID | Sev | Problem | Check | Stage | First seen | Hit again |
|---|---|---|---|---|---|---|
| PD-337 | blocker | API or dev tokens exposed during the build still live, test records not deleted | manual | live | Enlightened Medical 2026-10-11 | 4 |
| PD-340 | blocker | Audit protocol: audit ran against the right target and the current build | manual | post-build | MyWellnessStudio 2026-09-17 | 2 |
| PD-342 | blocker | Audit protocol: coverage stated honestly, including what was not checked | manual | post-build | Marylebone 2026-11 | 3 |
| PD-343 | blocker | Audit protocol: every check used was proven able to fail | manual | post-build | Reddy 2026-10 | 3 |
| PD-344 | blocker | Audit protocol: fidelity claims backed by measurement and live interaction, not stills or code shape | manual | live | NewEra 2026-09 | 3 |
| PD-350 | blocker | Baseline content judged absent, orphaned or junk on single-method evidence | manual | live | MyDentalTouch 2026-09-10 | 3 |
| PD-353 | blocker | Fidelity signed off from structure, grep or stills instead of measured comparison | manual | live | Beyond The Needle 2026-09-20 | 5 |
| PD-354 | blocker | Julia QA not started, not cleared or QA sheet stale | manual | live | Reddy 2026-10-30 | 1 |
| PD-356 | blocker | Launch build differs from pushed origin/main (stale clone, uncommitted or unstaged work) | manual | post-build | MAVAN-HQ org 2026-09-09 | 8 |
| PD-361 | blocker | Owner-supplied inputs missing at launch (forms, tracking IDs, copy, images, favicon, share image) | manual | post-build | My Wellness Studio 2026-09-09 | 8 |
| PD-362 | blocker | Page inventory built from nav or partial sitemap instead of all sitemap indexes | manual | post-build | MyDentalTouch 2026-09-09 | 4 |
| PD-364 | blocker | Pre-DNS gate or verifier never proven able to fail | auto gate + manual | post-build | Parity tool (migration-tools) 2026-09-19 | 10 |
| PD-367 | blocker | Source of truth per project not recorded, wrong source used | manual | post-build | FAB Face & Body 2026-09-30 | 8 |
| PD-338 | high | Artifact-build rule broken: template structure not kept, sections added, moved or dropped | manual | live | NewEra (new build) 2026-11-10 | 0 |
| PD-339 | high | Audit protocol: 'absent' or 'missing' claims confirmed by two independent methods | manual | post-build | BeyondTheNeedle 2026-09-21 | 3 |
| PD-341 | high | Audit protocol: browser measurement environment verified before trusting a reading | manual | live | Template-1 2026-08 | 3 |
| PD-345 | high | Audit protocol: Julia's sheet audited column by column with re-runnable scripts | manual | post-build | Reddy 2026-10 | 2 |
| PD-347 | high | Audit protocol: page inventory built from the full sitemap and agreed scope, not from the nav | manual | post-build | Template-2 2026-09 | 2 |
| PD-348 | high | Audit protocol: source of truth recorded at intake and applied in order | manual | post-build | Reddy 2026-10-13 | 2 |
| PD-349 | high | Audit protocol: verification done on the deployed URL, not only the dev server | manual | live | Artis 2026-09 | 2 |
| PD-352 | high | Design nodes built that are not visible on the page | manual | post-build | Ivory 2026-09-07 | 1 |
| PD-355 | high | Julia sheet columns beyond routes and meta not implemented or audited | manual | post-build | Zare Cosmetic Surgery 2026-10-06 | 0 |
| PD-357 | high | Launch repo, Vercel project and production domain target not recorded or confirmed | manual | cutover | Emface NY 2026-09-15 | 1 |
| PD-358 | high | Mobile and tablet layouts derived with no design reference not reviewed | manual | live | mavan-scaffold 2026-09-21 | 2 |
| PD-360 | high | New client build hand-rolled instead of scaffolded with the build tooling | manual | post-build | General (new builds) 2026-09-22 | 0 |
| PD-365 | high | ROADMAP and audit artifact open items stale or untracked at sign-off | manual | post-build | MyDentalTouch 2026-09-11 | 7 |
| PD-366 | high | Site verified on dev server only, not on the deployed production build | manual | live | Template-1 demo 2026-08-19 | 9 |
| PD-369 | high | Staging branch merged with main after every artifact-build push | auto gate | post-build | NewEra 2026-10 | 1 |
| PD-387 | high | QA tooling loads the live site in parallel and trips its WAF (429, then an IP block) | manual | post-build | MyWellness 2026-12-07 | 3 |
| PD-396 | high | A generator rewrites a shared config file and wipes keys another session/tool owns | manual | post-build | MyDental 2026-12-07 | 0 |
| PD-458 | high | Post-DNS test submitted to the old site (resolver still cached the old A record) | manual | cutover | MyWellness 2026-12-11 | 1 |
| PD-336 | medium | Age-gated or restricted content not tested on direct URLs | manual | live | Reddy 2026-10-14 | 0 |
| PD-346 | medium | Audit protocol: launch context asked before findings are raised | manual | post-build | MyDentalTouch 2026-09-09 | 1 |
| PD-351 | medium | Build phases or recheck rounds skipped (typed data, per-page audit, recheck) | manual | post-build | Artis (new build) 2026-11-03 | 0 |
| PD-359 | medium | Mobile and tablet verification coverage sampled, not recorded | manual | live | Balance 2026-10-01 | 0 |
| PD-363 | medium | Pages built with no approved design (invented layout or copy) | manual | post-build | LHP/Artis/Mavan 2026-11-03 | 0 |
| PD-368 | medium | Staging branch lags main on artifact-build repos | manual | post-build | NewEra (new build) 2026-11-10 | 0 |
| PD-417 | medium | QA check misses ours because the build renamed the element's class; the report blames the page | manual | post-build | Artistry 2026-12-09 | 0 |
| PD-427 | medium | QA tooling ignores the requested concurrency, so a capped run still floods the machine | manual | post-build | Artistry 2026-12-09 | 0 |
| PD-459 | medium | Office address challenged by the host's automatic firewall after launch checks | manual | cutover | MyWellness 2026-12-11 | 0 |
| PD-482 | medium | Build rebuilt while a QA or registry pass is reading dist (the results describe no single build) | manual | post-build | NewEra 2026-12-13 | 0 |
| PD-516 | medium | DNS edit saved in the Nexcess portal but not served for about 10 minutes | manual | cutover | Pittsburgh 2026-12-22 | 0 |
| PD-534 | medium | WooCommerce PayPal Payments 'Simulate webhooks' always fails (plugin bug since 3.3.1): not a site fault | manual | cutover | BTN 2026-12-30 | 0 |

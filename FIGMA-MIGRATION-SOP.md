# Figma → Astro Migration SOP

**What this covers:** the full build process for a client migration driven by
a real Figma design file — from first section to a site producing
near-identical output to the Figma spec, ready to replace that client's
currently-live Elementor site. This is a different process from
[`MIGRATION-TO-LAUNCH-SOP.md`](./MIGRATION-TO-LAUNCH-SOP.md), which starts
from an already-cloned Elementor DOM and fixes it forward. This SOP starts
from a design file and builds forward, and produces the same kind of
launch-ready output at the other end. Use this one when the brief is "here's
a Figma link, build the site" — which is the standing instruction for every
migration going forward, including the next 4 already assigned.

**Who this is for:** whichever Claude Code thread is running one of those
migrations. Read this file in full before the first section of each new
client. It is not optional background — every rule in here exists because
skipping it produced a real, corrected defect on the project this SOP was
extracted from (Balance Aesthetic & Wellness). Treat a rule you're tempted to
skip as a rule this doc failed to justify well enough, not as one you get to
skip.

**Status:** written 2026-09-25, at the end of the Balance Aesthetic &
Wellness rebuild — the first project run this way. Extended 2026-09-30 with
real findings cross-checked against two other live Figma migrations running
in parallel (Zare Cosmetic Surgery, FAB Face & Body) — several of the same
bug classes independently recurred on those builds too (Parts 2, 3, and 4
mark which items are cross-confirmed this way). Every rule below traces to
something that actually happened on a real build: a defect found and
corrected mid-project (often more than once before the underlying pattern
was actually named), or a pattern that worked and is worth repeating
deliberately instead of by luck. Nothing here is theoretical, and nothing
has been left out for brevity — this document is written to be complete,
not short.

**Companion documents:**
- [`TEMPLATE-COMPLETENESS-CHECKLIST.md`](./TEMPLATE-COMPLETENESS-CHECKLIST.md)
  — still the bar for "is a template/component actually done," referenced
  throughout Part 6 below.
- `mavan-scaffold/README.md` and `mavan-scaffold/cli/spec.js --help` — the
  actual tool this SOP assumes you're using for every spec pull. If a
  command below looks unfamiliar, that file is more current than this one.
- Each client project's own `CLAUDE.md` and `ROADMAP.md` — this SOP is the
  cross-project process; those two files are that one project's own live
  instance of it. Part 14 covers what belongs in each.

**The one-sentence version:** pull real numbers before writing markup, build
toward those numbers exactly, verify what you built against a screenshot at
two widths before calling anything done, crawl the finished build the way a
search engine would before calling it launch-ready, and when the Figma file
is ambiguous or wrong, say so instead of guessing — every other rule in this
document is a specific, hard-won consequence of that one sentence.

---

## Part 0 — Before the first section

1. **Environment preflight.** `npm run preflight` (or `node
   scripts/preflight-check.js` if the project predates the npm script).
   Verifies Node against the project's `engines` minimum, npm, and a
   configured global Git identity. Don't scaffold, install, or commit until
   it passes.
2. **Scaffold with the tooling, never by hand.** A git URL + a Figma URL
   means `node mavan-scaffold/cli/new.js "<Client Name>"`, not a hand-rolled
   Astro project. This alone was worth roughly an hour per project on prior
   builds and guarantees the new project already has a working Nav/Footer/
   Layout, `tokens.css`, `siteData.ts`, CSP generation, and a registered
   dev-server port before section 1 exists.
3. **Check `mavan-library` before writing any new component.**
   `node mavan-library/cli/add.js list`, then `add <ComponentName>` for
   anything that matches. This copies into `src/components/shared/`,
   resolves same-library dependencies, and is safe to re-run — never
   silently overwrites a file you've since customized.
4. **Get the full page inventory before building page 1.** List every page
   type the client actually needs, and for each one, list its Figma frame
   URL. A migration that discovers a missing page type on page 9 has to go
   back and re-check every earlier page's nav for a link that should have
   existed from the start (this happened on Balance: Services category hubs
   and an About > Press page were both missing until an explicit nav audit
   caught it — see item 5). Get the inventory agreed with whoever's briefing
   you before section 1, and check every new page against the footer/nav's
   *existing* links first — a footer or nav item pointing at a route that
   doesn't exist yet is a strong signal that page type is expected, not
   optional. It was, both times, on Balance.
5. **After building any page(s), explicitly re-check nav and footer wiring —
   don't assume it followed from building the page.** This is worth calling
   out as its own numbered step because it was a real, named correction on
   Balance: after building 6 new pages in one batch, none of them had been
   linked from the header nav, and it only surfaced when asked directly
   ("did you actually add everything we just built into nav?"). Building a
   page and linking it are two separate actions. Treat "is it linked from
   nav/footer" as its own checklist line for every batch of new pages, not
   an assumed side effect of building them.
6. **Set up `ROADMAP.md` from the start**, not retroactively. See Part 14.

---

## Part 1 — The three-tool spec pull (mandatory, every section, no exceptions)

This is the single highest-leverage rule in this document. Every real defect
category in Part 4 traces back to one of these three tools being skipped for
one section.

Text-metadata extraction alone is not a spec pull. On Balance it missed: an
image on the wrong side, a stretched column that should have been a fixed
centered pair, a hardcoded crop that only worked for one instance, and copy
that didn't match the file. Every section gets all three before a line of
markup is written:

1. **Metadata** — the node tree: x/y positions, widths, gaps.
   ```bash
   node mavan-scaffold/cli/spec.js "<page frame url>" --list
   node mavan-scaffold/cli/spec.js <fileKey> --nodes <section node id>
   ```
   This is where you catch "photo is on the left, not the right" and "the
   gap is 140px, not 96px" — read the actual coordinates, don't assume a
   column stretches to fill space just because that looks reasonable. For a
   section that exists at multiple widths, pass all its frame URLs at once
   with `--labels mobile,tablet,desktop` for a responsive type table and a
   suggested `clamp()` — **check that fit against the middle frame before
   using it**; a design tool's "fluid" heading is often flat below ~768px
   and a vw formula above it, not one real curve.
2. **Screenshot** — `get_screenshot`, real resolution (1200px+
   `maxDimension`, not a thumbnail). Metadata tells you a list exists; the
   screenshot tells you it's bulleted, or that a static frame's "item 1 is
   lit up" is just where the designer's cursor happened to be, not a real
   default state.
3. **Design context** — `get_design_context`, for real measured values per
   instance: exact spacing, line-height, weight, and — critically — the
   real rendered text, including line breaks and list structure that a raw
   text export collapses into one run-on paragraph.

A value any of these three report is the value to build. **A value none of
them cover is a question, not a judgment call.** Stop and ask, or flag it
in-code and in `ROADMAP.md` — never invent a plausible-looking number. If a
tool has moved or been renamed, find it rather than working without it.

### Diagnostic technique: determining a heading's real semantic size

When a component's own default size looks visually plausible but is
actually wrong (see Part 6's default-value bug), or when a Figma text
style's name doesn't obviously map to H1/H2/H3, don't guess from the point
size alone — measure the **rendered line-height**, which is a more reliable
fingerprint than font-size because it doesn't get confused by a heading that
happens to render at a size close to two different real tokens. Take a
heading's real rendered box height, divide by its line count, and compare
that per-line figure against the token scale's own line-height ratios:

> A 2-line, 556px-wide heading measuring 106px tall is 53px/line. That's
> H2's own 1.104 line-height on a 48px font, not H1's roughly 1.139 on 72px
> (which would read closer to 82px/line). A single-line 556px heading
> measuring 47px tall is H3's own 1.306 line-height on 36px, not H2's 53px.

This is how the Balance's H1-vs-H2 and H2-vs-H3 defaults bug (Part 2) was
actually confirmed, on two separate pages, before touching any shared
component. Use it any time "which named size is this really" is in doubt.

### Verify the section inventory before building, every time

A Figma file holds abandoned and hidden frames. Before building a
multi-section page, confirm the section list by checking that consecutive
sections' Y-offsets are actually gapless (no hidden frame sitting between two
visible ones) and by checking the total rendered height against a full-page
screenshot. Don't build content Figma's API happens to return if it isn't
actually visible on the real page — and don't silently skip a section that
*is* visible just because the metadata summarized it strangely.

### When two frames look like the same real page, confirm before building both

If two differently-named Figma frames turn out to have byte-identical (or
near-identical) content, don't assume they're two real distinct pages — this
happened on Balance, where a frame also named "Signature Treatments" turned
out to be a duplicate of the top 5 cards of a completely different page (the
Facials hub), not a second real content type. Confirmed with the client
before building anything, and treated as a Figma mistake, not built as a
second page. When in doubt, this is exactly the kind of thing to flag and
ask about rather than silently build twice or silently build once and hope.

---

## Part 2 — The trap list

Real bugs this kind of build ships more than once, each one because a step
in Part 1 was skipped. Check every section against this before calling it
built:

- **Image requested at display size = dead crop.** `<Image width={556}
  height={632}>` matching the CSS box exactly means the framework pre-crops
  server-side — zero overflow left, so `object-position` silently does
  nothing no matter what it's set to. Always request the image at its real
  oversized crop (Figma's own node position, or the source file's true
  aspect ratio scaled to the display width), then crop client-side with
  `position: absolute` inside an `overflow: hidden` box, positioned via
  `--crop-left`/`--crop-top` custom properties passed per-instance. This is
  the single most-reused pattern on Balance — every hero, every profile
  photo, every card image uses it.
- **Stretched column instead of a fixed, centered pair.**
  `grid-template-columns: 1fr 556px` when the metadata shows both columns
  are actually fixed width with a specific gap, centered as a compact unit
  inside a wider section. Read the actual frame widths.
- **Image side never checked.** Compare the photo frame's x-position to the
  text frame's x-position in the metadata — don't default to "right" or
  copy the previous section's side.
- **Static-frame state treated as a real default.** A screenshot showing one
  item "active" is usually just cursor placement during capture. Default to
  hover-only unless something else in the file confirms a real default
  state; build real logic (scroll-spy, etc.) if the content implies
  interactivity.
- **Shared component hardcoded to one caller's values.** Any per-instance
  value — image crop, side, size, copy, heading level/size — is a prop from
  the first build, even when there's currently only one call site. It will
  get reused, and the second caller's real value is never going to be a
  literal you baked into the component.
- **Independently-sized cards forced into a uniform row.** A carousel or
  card row's shared component frequently defaults to stretching every card
  to the same height (a `flex`/`grid` default). Check the metadata for each
  card's own real height before assuming uniformity — on Balance, one
  card-row's 9 cards ranged from 524px to 1463px tall, genuinely, and
  needed an `align-items: flex-start` override on that one page rather than
  the shared component's own stretch default.
- **Copy approximated instead of pulled verbatim.** Pull the real string
  from `get_design_context`, including inline links and list breaks — never
  paraphrase or reconstruct from a text-extraction dump.
- **Spacing guessed from a similar component.** Every margin/gap/padding
  value is measured for *this* instance, not pattern-matched from memory of
  what a similar section used elsewhere.
- **Hardcoded `font-size` (or any raw value) instead of a token.** Every
  text element points at a `tokens.css` variable. A raw px value in a
  component's `<style>` block is a bug on sight, whether or not the number
  happens to be right — see Part 6 for why "the number is right" is not
  sufficient and how this exact bug shipped twice on Balance in a way that
  looked correct until inspected.
- **A component's *default* prop value silently wrong for every caller that
  never overrides it.** Found on Balance in `ServiceHero`/`InfoSplit`/
  `FAQList`: the shared default was 72px/H1, the real measured value was
  48px/H2, and ~30 already-shipped pages were silently rendering wrong
  because nobody had passed an explicit override — the bug was invisible
  per-page because every page individually looked "consistent," just
  consistently wrong. See Part 6 for the fix procedure.
- **A prop the component's own type definition supports, but no render
  branch actually implements.** Found on Balance in `InfoSplit`: a
  `labelSegments` variant existed on the TypeScript prop type (added for an
  earlier page's real need) but neither of the component's two render
  branches ever actually checked for it — any real instance of it silently
  rendered with that content missing entirely, for months, with zero type
  error, because the type system has no way to know a render branch forgot
  a case. **A field existing in a component's `Props` interface is not
  proof the feature works.** When adding a new prop to a shared component,
  grep every place that component renders and confirm each one actually
  branches on the new prop, not just the one you're currently building.
- **A percentage-width image silently clamped.** Global `img { max-width:
  100% }` rules silently override an inline `width`/`height` set above
  100%. Verify a crop's real rendered box with `getBoundingClientRect()`,
  not a screenshot — a downscaled screenshot can itself introduce
  compression artifacts that look like a real bug, or hide a real one.
- **The browser's native anchor underline showing through a custom link
  treatment.** If every button/CTA/nav-link component sets its own explicit
  text-decoration but a plain inline `<a>` somewhere doesn't, the browser's
  default underline renders on top of whatever custom treatment exists —
  found sitewide on Balance via a location-list component, latent
  elsewhere. Fixed once, globally, with `a { text-decoration: none }` — but
  confirm afterward that no shared library component was relying on the
  browser default for a real underline it does want (some do, explicitly,
  via their own CSS — that's fine and unaffected by the reset).
- **`astro:assets`' `<Image>` silently defaults to `loading="lazy"`.**
  Invisible in normal dev/QA — the image still loads and looks correct —
  and only shows up as LCP inflation in a real PageSpeed/Lighthouse run.
  Hit independently on 3 different projects on this same migration wave
  (Zare: `Hero.astro`/`SolidHero.astro`/`PhotoCtaHero.astro`, the real LCP
  element on 47+ pages; FAB: their own sitewide hero component; Balance:
  `ServiceHero.astro`, ~97 of 143 pages). In every case the *homepage's*
  own hero component had already been hand-tuned and was fine — it was
  specifically the shared component covering the *bulk* of the site that
  had the gap, because nobody had run PSI against anything but the
  homepage. **"The homepage passed PSI" is not evidence the rest of the
  site did — grep every hero-role component specifically**:
  `grep -rln "<Image" src/components -R | xargs grep -L "loading="`, then
  check each hit against whether it's genuinely above-the-fold before
  touching it. Fix: `loading="eager" fetchpriority="high"` on the real
  hero/LCP image only — changing a genuinely below-the-fold image to eager
  is a regression, not a fix. PSI's own `lcp-discovery-insight` audit
  flags this directly (`eagerlyLoaded: false`), and `lcp-breakdown-insight`
  isolates the cost — on Zare this one fix (plus the embed-gating fix
  below) took Mobile Performance 48→96 and LCP 9.4s→2.3s.
- **A `defer`red third-party embed script still runs immediately once
  loaded, even when its element is far below the fold.** `defer` only
  delays *when* a script runs relative to HTML parsing — it does not gate
  on scroll position. A heavy widget (a form embed, a quiz, a chat tool)
  sitting below the fold can still dominate main-thread cost during
  initial page load; on Zare a below-the-fold Typeform embed was the
  single largest `bootup-time` entry on the whole homepage (~1,016ms).
  Fix: gate the script's injection on `IntersectionObserver` instead of a
  static tag — create and append the `<script>` element only once the
  widget's section is within ~150–200px of the viewport. Same widget, same
  behavior once visible, zero visual change, but its cost stops competing
  with above-the-fold content.

---

## Part 3 — Tooling-specific technical gotchas

These aren't Figma-fidelity issues — they're quirks of the specific stack
and testing tools this process uses, each one having produced a real false
signal (or a real silent bug) on Balance.

- **A `class` prop passed into a shared Astro component needs `:global()`
  in the *parent's* style block, or the rule silently never matches.**
  Astro's scoped CSS works by stamping every selector with the component's
  own auto-generated scope attribute — a class name handed to a child
  component as a prop doesn't carry the parent's scope onto the element the
  child actually renders, so a plain scoped selector in the parent
  targeting that class does nothing, with no warning. Wrap it in
  `:global(.the-class)` in the parent whenever you're styling a class you
  handed down as a prop into a shared component like `Button` or `Card`.
- **The browser preview pane's default size is not real desktop width.**
  It renders at roughly tablet scale by default. Explicitly resize to the
  real target width before trusting any "desktop" layout check — this
  project standardized on 1920px specifically because a real bug (a
  scrollbar-gutter dead-space issue) only reproduced there and not at
  1440px, so 1440 isn't "desktop enough" either.
- **A same-page hash-only navigation does not reliably reload scripts in
  the browser testing tool.** Navigating between two URLs that differ only
  by their `#fragment` does not trigger a fresh document load in this
  project's browser tool, which produced a false failure signal on a real
  anchor-scroll bug (the fix looked broken when re-tested this way, but was
  actually fine — the *test* was invalid, not the fix). **To test any
  hash/fragment-triggered page-load behavior, navigate via a genuinely
  different intermediate page first** (e.g. `/other-page` → `/page#slug`),
  never two same-page hash changes back to back.
- **The Figma MCP integration has an account-level burst rate limit on a
  Dev seat**, distinct from a View seat's separate 6-calls/month cap. It
  shows up as failures during a high-volume pull (e.g. fetching many
  individual image assets in a tight loop), not as a hard block — it
  recovers with slower, more sequential pacing. See Part 8 for the workflow
  this implies for image-heavy sections.
- **A stuck Vite dev-server module cache can make a real CSS/JS change look
  completely inert.** A saved edit can survive a hard reload, a cache-
  busting query string, even opening a brand-new tab, and still render the
  old version — even while a direct server-side `fetch()` of that same
  file shows the fresh, correct content. The only real fix is fully
  stopping and restarting the dev server, not just reloading the page. If
  a change looks live at the server (via `fetch`) but not in the rendered
  page, restart the server before spending time assuming the code itself
  is wrong.
- **A backgrounded/hidden browser-pane tab silently breaks CSS
  transitions, `requestAnimationFrame`, and JS-driven scrolling** in this
  project's browser testing tool — `scrollIntoView()`/`scrollTo()` do
  nothing and raise no error, `document.hidden` reads `true`. This
  produces convincing false-positive bugs: a carousel whose loop-reset
  logic depends on a `transitionend` event, for instance, looks completely
  broken (its index grows unbounded) when the pane is merely hidden, even
  though the logic is correct for a real foregrounded tab. A real mouse-
  wheel-driven `computer` scroll action still works even when the pane
  reads hidden — it's specifically JS-driven scrolling and CSS transitions
  that go dark. If an interaction "isn't working" during verification,
  check `document.hidden` before concluding the underlying code is broken.
  Separately, prefer driving carousel/loop logic off a `setTimeout` matched
  to the real transition duration rather than a `transitionend` listener
  regardless — the same unreliability shows up for a real visitor under
  `prefers-reduced-motion`, which can force transition durations to near
  zero sitewide and never fire the event as expected either.

---

## Part 4 — The content-fidelity decision tree

This is the part of the process that had to be corrected the most on
Balance, and it's worth internalizing as an actual decision tree rather than
a single "reproduce verbatim" slogan, because "verbatim" turns out to mean
different things for different kinds of defects.

**The default, always: reproduce the Figma source exactly, including its
mistakes.** Flag every mistake found — in-code comment plus a `ROADMAP.md`
entry — rather than silently fixing it. This is the load-bearing rule and it
does not change. What changed over the course of Balance is the definition
of "fixing" — some categories of "fix" are not invention at all, and treating
them as untouchable was itself overcautious. Four real categories emerged:

### 1. Mechanical, unambiguous restorations — safe to fix directly

A dropped final letter, a missing trailing period on an otherwise-complete
sentence, a run-together word (`customizeyoure` → `customize your`), a
missing closing parenthesis on an otherwise-complete phrase. These aren't
content decisions — they're keystrokes that clearly went missing, verifiable
by reading the surrounding sentence, not choices about what the copy should
say. Fix these when found. Leave an in-code comment saying what the source
had and that it was restored, so the change is auditable, not silent.

**Test:** could a proofreader fix this with zero knowledge of the business,
purely from the sentence's own grammar? If yes, fix it. If fixing it requires
knowing what treatment the business actually offers, what page it should
link to, or what claim is true — it's not this category.

### 2. Fixable using a fact *already established elsewhere on the same page or site* — fix, and cite the source

Real examples from Balance: an FAQ question "How long does a Xeomin session
take?" was paired with an unrelated safety answer — the real session-length
fact was already stated in that same page's own "Your Xeomin Experience"
copy, so the FAQ answer was corrected using that existing sentence (and the
orphaned safety content got its own new, correctly-labeled FAQ item rather
than being discarded). A closing CTA band on a Radiesse page was entirely
about Microneedling — the same page's own FAQ already established the real
fact needed ("Radiesse... supports collagen production"), so the band was
rewritten using that fact, not invented from scratch. A garbled sentence
("It's also an **t** without damaging the surrounding skin") was
reconstructed as "an effective tattoo removal option" because the same
page's own "Benefits" section had an item with near-identical wording
confirming the missing phrase's topic. A wrong internal link left over from
before a target page existed was corrected once the real page existed,
using the page's own now-real slug rather than a guess (see Part 5).

This is not invention because nothing new is being asserted — every fact
used already existed, verified, in the same document. It is real editorial
work, though, so **always leave an in-code comment naming exactly where the
fact came from**, and note it in `ROADMAP.md`. This category does not extend
to pulling facts from a *different* client project, a generic industry
assumption, or anything not already sitting in this exact file.

### 3. A wrong name/brand/number swapped for the right one already used elsewhere on the page — fix

A competitor's product name appearing where the page's own product name
belongs (`Hydrafacial` written where the page's real "Hydrodiamond Glow
Facial" was clearly meant, confirmed against the page's own repeated correct
usage elsewhere) is safe to correct. A capitalization slip in a name that's
spelled correctly everywhere else on the same page or site
(`ADvanced` → `Advanced`, confirmed against the same card's own other text)
is safe to correct. The test is the same as category 2: the correction is
sourced from the same document, not invented.

### 4. Genuine content gaps — flag, do not fill, do not guess

Two real Balance examples: one FAQ answer was garbled with actual words
missing (not just a dropped letter — a whole clause gone, leaving a bold
orphan `t` with no way to know what it said), and a page's "How We Treat"
section was word-for-word copy-pasted from a *different condition's* page,
literally naming the wrong condition six times. Neither is fixable from
anything on the page itself. Writing a plausible replacement would be
inventing medical/treatment claims about a real business — leave it flagged,
in-code and in `ROADMAP.md`, with a clear note on what real answer would fix
it (new copy from the client, or a pull from the live site being replaced,
whichever resolves first). **When genuinely unsure which category a defect
is in, treat it as category 4.** The cost of an unnecessary flag is someone
spends thirty seconds confirming it's fine. The cost of a wrong guess is a
factual claim on a medical business's website that nobody chose.

### Before logging anything as category 4: check the live site's actual DOM first

**"Figma only shows real content on the first item of a repeating
structure" (the first tab, the first accordion panel, the first carousel
slide) is not reliable evidence of a genuine content gap — check the live
site directly before accepting it as one.** This recurred independently
across multiple builds on this same migration wave, always the same shape:
a Benefits section, a bank of FAQ answers, 2 homepage tab bars, and an
announcement carousel on one project; Balance's own Testimonials section
and at least one "static screenshot" video section on another. In every
single instance, the live site's real DOM had full, real content for every
item — the original scrape/extraction had only captured what was visibly
active at scrape time (the first tab, the default-open accordion panel),
not what actually exists underneath. Checking Balance's own Testimonials
flag this way took one page load: the live site has 9 full real Google
reviews sitting in the page text, not hidden behind any interaction at
all — the content was never actually missing, only never captured.

Before writing off a thin or single-instance Figma section as a genuine
gap (category 4) and either building a placeholder or logging it as a
blocker, load the live site being replaced and read its real page text/DOM
directly — not just glance at what's visually showing on first paint. A
genuine category-4 gap still exists (Balance's own Skin Quiz sections
checked out as real gaps this same way — no working tool exists live
either), but don't assume one without looking.

### When the client (not Figma) is the better source

Figma is the default source of truth, but an explicit instruction from the
client contact overrides it for that specific content — this happened on
Balance for the Privacy Policy/Terms & Conditions pages (no Figma spec
existed; built from the live site's own real copy on direct instruction) and
for business contact data (phone/email/social — see Part 7). This is not a
loophole for judgment calls; it only applies when someone with the authority
to make that call has actually made it for that specific piece of content.
Absent that, Figma still wins, per the default at the top of this section.
When the source itself is internally inconsistent (e.g. a legal page's
visible "reply STOP" text names a different number than that same link's
real `tel:` href), don't arbitrarily pick one of the two conflicting values
— use the site's own already-established real fact instead, and flag the
inconsistency in the source rather than silently resolving it as if it were
unambiguous.

---

## Part 5 — Internal-link migration and the post-build link sweep

Pages built early in a migration frequently link out to the *old* live
domain for a concept whose real internal page doesn't exist yet — this is
correct and expected mid-build, not a bug, since the internal page genuinely
doesn't exist yet. It becomes a bug once the migration is far enough along
that the internal page *does* exist and the old external link was never
swapped.

**Run a dedicated sweep for this once most of the site is built, not
continuously.** The Balance version of this: build a mapping of every unique
external legacy-domain path still referenced anywhere in the codebase to its
real internal slug (some need conceptual matching, not literal string
matching — e.g. an old path like `acne-acne-scars` mapping to the real
internal slug `acne-scar-treatments`), then rewrite every confidently-matched
instance as a plain relative internal path. Never hardcode the old domain
into the replacement, even temporarily — a relative path survives the
eventual DNS cutover with no further changes needed.

**Leave genuinely ambiguous links external, explicitly, rather than
guessing.** Some external paths won't have one obvious internal match (a
generic category page, a specific product variant with no internal page of
its own yet) — leave those as real external links to the site being
replaced, and note why in `ROADMAP.md`, rather than force-matching them to
the nearest internal page.

**When one ambiguous external link repeats many times, resolve each instance
by its own surrounding context — don't pick one blanket target for all of
them.** A real Balance example: the same external link to `peptide-therapy`
appeared 7 times across the site, and could reasonably map to either of two
different real internal pages (`peptides-weight-loss` or
`peptides-anti-aging-longevity`) depending on what each individual paragraph
was actually talking about. Reading each instance's own sentence resolved 5
of the 7 one way and 2 the other — a single "just pick one" pass would have
gotten 2 of them wrong.

---

## Part 6 — Component and design-token discipline

### A hardcoded value that happens to match the token is still a bug

Found twice on Balance, in components built the same day as a sitewide
typography standardization but never included in it: `font: var(--text-body-
base-medium)` immediately followed on the next line by a literal
`font-size: 14px` — the literal always wins the cascade, so the token
reference was silently dead. This renders correctly by coincidence (or
doesn't — the two components disagreed with the token by 2px in one
direction and matched it by chance in the other) and passes a visual
screenshot check, which is exactly why it's dangerous: it only surfaces on a
deliberate audit, not on normal QA. **When auditing token adoption, grep for
raw `font-size:`/`color:`/etc. declarations outside `tokens.css` and check
each one against the actual token value — a match is not proof the token is
actually wired in.**

### When multiple pages show inconsistent ad-hoc heading/type sizes, run one sitewide standardization pass

Balance's real type scale went through exactly this: an audit found 11
pages using 21 distinct sizes for what should have been a handful of named
roles. The fix was not per-page patching — it was one pass establishing
**one size per semantic role, site-wide** (H1/H2/H3, and a 3-tier body
scale used contextually by content weight, plus one unified small-text
tier), encoded as named tokens, with every old per-template size name fully
retired rather than left around as unused dead weight. Do this as one
deliberate, sitewide pass once enough pages exist to see the real pattern,
not as an ongoing per-page guess.

### Before changing a shared component's default, sweep every caller first

The `ServiceHero`/`InfoSplit`/`FAQList` heading-size fix (Part 2) could only
be applied as a default-value change, instead of another per-page opt-in
patch, after confirming — by grepping every call site in the codebase — that
*zero* callers ever explicitly passed the old default value as an
intentional choice. That's what makes flipping the default safe: nothing
that already opted into the old value gets silently changed, because nothing
ever did. **Do this sweep before every default-value change to a shared
component**, not after. If even one caller explicitly set the old value on
purpose, the default can't just flip — that caller needs its own explicit
override preserved first.

### Extend a shared component with a new optional prop, confirmed per-instance — never fork it

Every real structural variant found on Balance (a second body paragraph, a
2-column no-image band, a nested sub-list, a nested item group) became a new
*optional* prop on the existing shared component, added the first time a
real page genuinely needed it and confirmed via `get_design_context` before
being added — never a forked copy of the component, and never assumed
uniform from one page onto the next without independently checking each new
page's own metadata. See the previous trap-list item for what happens when
a prop is added to the type but a render branch is forgotten.

### Distinguish a generic, multi-client library primitive from this client's own component

`mavan-library`'s shared primitives (`Button`, `Nav`, `Footer`, `Card`, etc.)
are reused across every MAVAN client and are deliberately decoupled from any
one client's token names — a `Button` variant that hardcodes `--text-button`
at 14px is fine even if it doesn't match Balance's exact scale, because it's
meant to work with whatever generic `--font-family-base` alias the current
client's `tokens.css` provides. Don't "fix" a generic library component's
internal defaults to match one client's specific token scale. Do add a new,
clearly-named variant when a client wants a genuinely new treatment (see
Part 11) rather than repurposing a generic fallback variant that other
pulled instances might rely on. Before touching a shared component at all,
check whether it's even live anywhere — a full caller sweep (grep every
import of it) costs one command and prevents spending effort "fixing" dead,
unused scaffolding that no real page renders.

### Promote on proven reuse, not preemptively

Don't extract a component into `mavan-library` speculatively. Wait for a
second, genuinely different real caller to prove the shape actually repeats
(`DynamicHeightCarousel` and `InquiryPopup` were both promoted this way on
Balance, only after Membership proved the same shape Packages had already
built). A component copy-pasted once, "just in case," is dead weight if the
second use never needs it and a wrong abstraction if it does.

---

## Part 7 — Business data and assets

### Business contact data comes from the live site being replaced, not Figma

Figma rarely has the client's real phone/email/social URLs correct or
complete — pull these from the live site being replaced, and verify anything
that looks inconsistent before trusting it.

### Recognize dynamic number insertion (DNI) before "fixing" a phone number

If the same business shows **more than one** phone number across different
pages or reloads, and those numbers share a prefix with only the last 1–2
digits varying (Balance: 5+ variants of `358-4XXX`), that's the signature of
a call-tracking pool (CallRail, GHL's own DNI, etc.), not a typo repeated
several times. Don't silently normalize to one number without flagging that
this needs a real answer about the tracking platform — the site may need to
reimplement real dynamic insertion rather than hardcode a static number. A
business's Google Business Profile ("Primary Phone" / "Alternate Phone"
fields) is a useful cross-reference when picking the one number that's
static and consistent everywhere as an interim value.

### Real patient/client photography — flag, don't re-litigate, but know where it came from

If real (non-stock) patient or team photography is pulled directly from an
already-client-approved Figma file, it doesn't need independent consent
re-verification during the build — that approval already happened upstream.
It's still worth a one-line note of where a given photo came from if the
question ever comes up later, given the sensitivity of real-person imagery
on a medical/aesthetic-adjacent site. This is informational, not a blocker —
don't hold up a build over it, just don't lose track of the fact.

### Asset extraction

- **Wordmark logos** are frequently one `<path>` per letter, in source
  order — isolate the first path into its own viewBox for a favicon
  initial rather than shrinking the full logo into a square.
- **Pull real embedded resolution**, never a canvas-scaled export — the
  Figma tool's asset-download call should return `rawImages`, not a
  re-rendered PNG at whatever size the canvas happened to show it.
- **Generate OG images** (1200×630) from the same real source assets via
  `sharp`, rasterizing an SVG composition rather than screenshotting
  anything.
- **Image sizing:** request at `width={image.width}` only when the source
  file's real resolution is already close to its display size; when the
  source is meaningfully larger (a raw stock photo, an oversized Figma
  export), target roughly 2× the real rendered display width instead of
  the full source — an oversized request gets browser-downscaled and can
  visibly soften.

### Self-hosting fonts

1. Check whether the live site being replaced already self-hosts the
   families needed, in case those files can be reused directly. On Balance
   this looked promising (the live site's CSS referenced the same family
   names) but turned out to be a dead end — its CSS declared `font-family:
   Outfit` but never actually loaded a matching `@font-face`, so nothing
   was really being served. Verify by checking the page's *actually
   loaded* stylesheets (`document.styleSheets`), not just what
   `getComputedStyle` reports — a declared-but-unloaded font name and a
   real, working one look identical from `getComputedStyle` alone.
2. Fetch the family/weight list straight from Google's CSS2 endpoint with a
   modern browser User-Agent (`curl -A "Mozilla/5.0 ... Chrome/120 ..."
   "https://fonts.googleapis.com/css2?family=...&display=swap"`), which
   returns real woff2 URLs rather than legacy ttf.
3. **Check for repeated URLs across weights before downloading each one
   separately.** Modern Google Fonts families are frequently variable
   fonts — the CSS2 response reuses the *identical* file URL for every
   requested static weight of one family. Balance needed 11 weight/family
   combinations across 4 families and it was really only 4 unique files
   (~120KB total), each declared locally with a `font-weight: <min> <max>`
   *range* on one `@font-face` rather than one block per weight.
4. Filter to the `latin` unicode-range subset only for an English-language
   site — skip cyrillic/vietnamese/greek/etc. subsets Google bundles by
   default.
5. Replace the CDN `<link>`/`preconnect` tags with the local stylesheet,
   then **also tighten the CSP** — `font-src`/`style-src` allowances for
   `fonts.googleapis.com`/`fonts.gstatic.com` are now dead and should be
   removed, not left in "just in case." Leave a comment at the CSP
   generation script flagging this exact cleanup for whenever fonts
   eventually get self-hosted, so it isn't missed on the next project that
   ships with CDN fonts first and self-hosts them later.

---

## Part 8 — Bulk/gallery image fetching at scale

A before/after gallery, a large portfolio grid, or any section with dozens+
of real photos needs a different workflow than a normal section's 1–3
images:

1. **A bulk `download_assets` call against a whole category/subtree
   silently truncates** at roughly 20 raw images per call. On Balance's
   19-category, 153-tile gallery, trusting one bulk call per category
   silently dropped real photos from 5 of the 19 categories (worst case:
   9 of 28 tiles for one category) — invisible until each category's tile
   count was cross-checked against what actually downloaded.
2. **The fix is a full per-tile fetch**, not a smarter bulk call: pull
   every tile's own node id first (`get_metadata` on the category frame),
   then issue one `download_assets` call per tile, picking the
   largest-area image fill as the real photo when a tile has more than one
   fill (a real upload plus a smaller decorative duplicate, in Balance's
   case). Slower, but the only approach that guarantees every photo lands
   in its correct grid position for every category, not just the ones that
   happened to fit under 20.
3. **Expect to hit the Dev-seat rate limit (Part 3) during this**, since a
   per-tile fetch at this volume is exactly the kind of burst that
   triggers it. It's not a hard failure — splitting the work across a few
   parallel background agents and falling back to slower, sequential
   retries for whichever ones failed on the first pass recovers cleanly.
   Don't treat one failed fetch as a reason to fall back to the bulk
   (truncating) call for that category — retry the specific missing tiles
   individually instead.

---

## Part 9 — Responsive fallback policy when no mobile/tablet Figma frame exists

This is close to guaranteed to recur — confirm it explicitly per project
(a direct metadata search across the whole file for a second frame of the
same page under a different name), don't just assume it from one page.
Balance confirmed, file-wide, that exactly one frame existed per page,
always the desktop width, for every page type.

When that's confirmed true for a project, the standing fallback is MAVAN's
fluid-typography policy, not a per-project invention:

- **Breakpoints:** phone ≤767px, tablet 768–1024px, desktop ≥1025px — for
  layout, not just type.
- **Type scale:** `clamp(min, rem-base + vw, max)`, anchored at 375px
  (mobile minimum) and the Figma file's own measured desktop value (its
  real frame width — 1440px on Balance) as the max. This blends `rem` with
  `vw` specifically so the curve still respects a visitor's own browser
  text-size setting rather than pure-`vw` scaling, which ignores it
  entirely.
- **Line-heights** as unitless ratios (computed from each style's own
  desktop px/px pair), not fixed px, so leading scales proportionally
  instead of looking too loose once the font-size shrinks toward the
  mobile minimum.
- **The mobile minimum itself is an editorial judgment call, not a spec
  value** — document that plainly (a comment block at the top of
  `tokens.css` worked well on Balance) and flag it in `ROADMAP.md` as
  worth a real client sign-off, same as any other judgment call. Headings
  shrink the most on mobile (they break layout hardest left desktop-sized);
  body/legal copy barely shrinks (readability/compliance); buttons and the
  smallest text tier don't shrink at all.

---

## Part 10 — New content-type and navigation architecture patterns

Migrations regularly introduce content types the old site's nav never had a
slot for (Balance added Packages, Membership, Treatments By Age, Treatments
By Area, Signature Treatments, Events & Promotions — none of which existed
as their own nav concept before). Recurring patterns worth applying
directly rather than re-deriving each time:

- **Multiple real instances of a new content type, but no Figma index/
  listing page** → route it via a nav (and/or footer) dropdown listing each
  real instance directly, and don't build a placeholder index page at the
  bare parent route. This is the same shape Conditions, Services, By Age,
  and By Area all ended up using on Balance — `/services` and
  `/services/face` intentionally 404, only the real leaf routes exist,
  because that's genuinely what the Figma file specified (a flyout, not a
  landing page). Don't invent an index page to fill the gap; build to what
  the file actually shows.
- **When a nav dropdown grows past roughly 15–20 flat items, group it —
  using the *same* categorization the design already established
  elsewhere**, not a freshly invented grouping. Balance's Conditions
  dropdown (24 pages) and Services dropdown (30+ pages) were both grouped
  into the exact category labels the homepage's own service tiles already
  used, rather than inventing new category names for the nav specifically.
- **Confirm a shared component's actual existing capabilities by reading
  its render logic, before assuming new code is needed.** A 3-level nav
  nesting requirement (a dropdown item that's *also* a flyout parent) on
  Balance turned out to already be supported by the existing `Nav.astro`
  render logic — confirmed by reading the component's code, not assumed
  from "it probably doesn't support that yet." Check before building.
- **When Figma shows a modal/popup component but not its real trigger
  logic** (which button opens it, with what pre-selected state), build the
  single most reasonable default — e.g. each card's own primary CTA opens
  the popup pre-selected to that card's own item — and flag it explicitly
  for the client to confirm, rather than either leaving the interaction
  entirely unbuilt or silently deciding it's definitely correct with no
  flag. Balance shipped two separate popups this way (Package and
  Membership inquiry), both flagged, neither blocking the rest of the
  build.
- **When more than one popup/modal exists on the same page, scope each
  one's trigger wiring with an explicit discriminator prop** (Balance used
  a `kind: "package" | "membership"` prop that scopes which cards' buttons
  open which popup) so two real popups never cross-wire — a card's CTA
  silently opening the wrong modal is a real, easy-to-miss bug class once
  more than one modal exists on a page.
- **A Figma frame that's a static screenshot of a third-party embed** (an
  interactive quiz tool, a YouTube video) isn't something Figma itself can
  give you a working version of. Reproduce it as a real static image
  placeholder using the real screenshot asset, flag clearly that no real
  interactive tool/video URL was specified, and don't fake interactivity
  that isn't actually there.

---

## Part 11 — Explicit design deviations from Figma (new UI requested mid-build)

Sometimes the client asks for something that isn't in the Figma file at all
— a new button style shown as a reference screenshot from an unrelated site,
say. This is a legitimate override of the Figma-is-truth default (see Part
4), but it still has rules:

1. **Copy the reference's mechanics, never its literal colors/brand
   values**, unless told otherwise. A reference screenshot showing a black-
   and-gold button means "solid fill, rounded, bold uppercase" — not
   literally that gold. Rebuild it from the client's own already-established
   palette tokens.
2. **Prefer a token that's already defined but unused over inventing a new
   value.** Balance's `tokens.css` had `--button-radius: var(--radius-
   pill)` defined from the project's start specifically for a
   hypothetical solid CTA button that the real Figma design never actually
   needed (every real CTA used an underlined-link style) — when the client
   asked for a real solid button, that pre-defined pill radius was the
   correct, non-invented choice, not a fresh guess at a border-radius.
3. **Add a new, clearly-named variant instead of repurposing a generic
   "primary"/fallback variant** other instances might rely on (see Part 6).
4. **Scope the change to exactly what was asked before expanding it.** If a
   site has one visual pattern (say, an underlined CTA) reused in 40+
   places, and the client asks to change "the book consultation button,"
   apply it to the single, unambiguous instance that matches the request's
   own context first (on Balance: the header nav button, matching the
   reference screenshot's own nav-bar context) — verify it live, then
   explicitly ask whether to extend it everywhere else that pattern
   repeats. Don't silently redesign 40 instances from a request that named
   one.

---

## Part 12 — Verification discipline

### The loop, every section, before it counts as done

1. **Build it**, following Parts 1–2.
2. **Screenshot the live section at 1920px width** — 1440px is not
   desktop-enough; a real scrollbar-gutter bug on Balance only showed up at
   1920. Compare side-by-side against the Figma screenshot from the spec
   pull, section by section.
3. **Screenshot the live section at 375px, independently.** A desktop fix
   does not imply mobile is correct, and vice versa — check both every
   time, even for a change that "should only affect one."
4. **For anything not obviously correct from a screenshot** — exact
   spacing, whether a crop actually has room to move, which token a text
   element resolves to, whether a heading tag is really `<h1>` vs `<h2>` —
   read it with `getComputedStyle`/`getBoundingClientRect` in the browser
   instead of eyeballing a screenshot. The computed value is the source of
   truth, not the pixel-peek — a downscaled screenshot can itself produce
   compression artifacts that look like real bugs.
5. **For anything interactive** — a carousel, a popup, a hover-swap, a
   scroll-triggered animation, tab-switching — actually click/hover/scroll
   through it live in the browser and watch what happens, not just confirm
   the DOM/markup looks right. A static DOM check cannot catch a carousel
   that doesn't advance, a popup that opens the wrong modal, or a hover
   state that never fires — all real categories of bug that only a genuine
   watch-and-interact pass catches.
6. Only after steps 2–5 pass is a section done. A section that fails goes
   back to the spec pull in Part 1, not to a quick patch — a wrong value
   usually means a step there was skipped, and patching the symptom leaves
   the same class of bug in the next section.

### Build vs. check — know which one actually catches what

`npm run build`, not just `npx astro check`, before committing **any**
change to an inline `<script>`'s content. The postbuild step regenerates the
CSP's `script-src` hash allowlist from the actual built output; `check` does
not run it, so a committed CSP and the deployed markup silently drift apart
and the script gets blocked in production. This applies to every inline
script content edit, not just new scripts — even a comment-only change to an
inline script's body changes its hash.

When the *type* of resource loading changes (not just script content) — e.g.
self-hosting fonts instead of a CDN — review the **rest** of the CSP by
hand, not just the auto-regenerated `script-src`. `font-src`/`style-src`/
`connect-src` allowances aren't regenerated automatically and can go stale
in the other direction: an origin nothing loads from anymore, still allowed.

### Native browser fragment-scroll fights a JS override across a page's full load lifecycle, not just once

If a page needs to land somewhere other than the browser's own native
`#hash` scroll target (Balance: landing at a carousel's own hero-top instead
of vertically centering a mid-page card), a single `scrollTo()` call — even
delayed — will lose the race, because the native scroll-to-fragment
behavior is queued against the target *element* at navigation start, not the
live hash string, and can re-fire more than once as the page's own images
finish loading and shift layout. Stripping the hash from the URL does not
stop it either. The real fix is reasserting the intended position on a short
interval for several seconds after load, with a safeguard that stops
instantly the moment the visitor's own real scroll/wheel/touch/key input is
detected — so the reassertion never fights a visitor who starts scrolling on
their own. (See Part 3 for the testing-tool gotcha that makes this
specifically tricky to verify.)

---

## Part 13 — Crawl-based technical QA

The three-tool spec pull (Part 1) and the verification loop (Part 12) both
operate one page at a time. A real category of defect is only visible in
aggregate, across the whole built site, and neither of those catches it:
duplicate `<title>`s, duplicate `<h1>`s, pages with an unusually high count
of external outlinks, and dead/404 internal links. Balance found real
instances of all four this way, each invisible from any single page's own
verification pass.

**Run a full crawl (ScreamingFrog or equivalent) against the built site**
once a meaningful number of pages exist, and again after any large batch of
new pages — not once at the very end only. What each finding actually means:

- **Duplicate titles / duplicate H1s** — usually a real content-generation
  bug (a template field left unfilled and silently defaulting from a
  neighboring instance, or a genuine copy-paste in the Figma source itself,
  per Part 4). Fix at the data layer once identified.
- **A cluster of pages with high external-outlink counts** is frequently a
  *symptom*, not a design choice — see Part 5's internal-link sweep. It
  usually means several pages were built before their own real internal
  target pages existed yet, and the external stand-ins were never swapped
  once the internal pages shipped.
- **Dead internal links (404s)** point at either a typo'd route or a page
  that was planned but never actually built — cross-reference against the
  page inventory from Part 0.

Treat a crawl as a recurring pass, not a one-time gate — a page fixed today
can introduce a new duplicate title tomorrow if its content comes from the
same template as another page added later. Re-run before calling the whole
migration launch-ready (see Part 15).

---

## Part 14 — Git, ROADMAP.md, and the collaboration rhythm

### Never commit or push without an explicit instruction, every time

One approval to "commit and push" covers both actions together for that
batch — it does not carry forward to the next batch of work. Ask again next
time, even if the previous answer was yes.

### Batch commits by logical grouping, not by size alone

Neither one commit per typo fix nor one giant commit for a day's work. Group
by what the commit message can honestly describe as one coherent change —
e.g. "fix dead CSS token references" as one commit, "clean up flagged
content bugs across services/packages" as a separate one, even if both
happened in the same working session. When staging accidentally bundles
unrelated changes together (easy to do when re-staging after a partial
`git reset`), catch it with `git status`/`git diff --cached` **before**
committing, not after — splitting a bad commit after the fact is more work
than staging carefully once. When two genuinely different fixes land in the
same file in a way that can't be cleanly split (e.g. a phone-number sweep
and a content fix both touching the same lines), fold both into one honest
commit message rather than forcing an artificial separation.

### Every commit ends with the required attribution line

If a commit is made without it, fix it via `git commit --amend` — but only
while the commit is still unpushed. Once pushed, a new commit is required
instead; never rewrite pushed history to fix a missed attribution line.

### `ROADMAP.md` is the one durable status document — keep it singular

Maintain a `## Launch Readiness` section at the top as the current,
numbered, authoritative audit — every item either open with an owner, or
struck through with a "Fixed <date>" note explaining what changed. Below it,
a `## Status` section is a chronological build log — append-only, never
edited to look like it always said the current thing. **Do not let a stale
duplicate section drift out of sync with the current one** — Balance
accumulated an old bottom "Open questions" section, written before the top
"Launch Readiness" audit existed, that silently duplicated several already-
resolved items and buried a couple of genuinely new ones. When a fix lands,
update every place that mentions the issue, not just the newest one — search
for the topic across the whole file, don't assume there's only one relevant
entry.

**Distinguish "backlogged, not currently blocking" from "backlogged, but
this specific item IS a launch blocker" explicitly** — don't let the two
collapse into one undifferentiated pile. Balance kept a numbered "Blockers"
section separate from other backlog categories for exactly this reason, and
moved at least one item (a placeholder deploy-domain config) into it
retroactively once its real launch-blocking status became clear.

Update `ROADMAP.md` after every batch of work, before reporting the batch as
done — not as a separate later cleanup pass. A stale-comment bug (a code
comment describing a bug that a later fix already resolved, left un-updated)
is a real defect class of its own — it actively misleads the next reader,
worse than no comment at all. When fixing something a comment references,
update or remove the comment in the same edit.

A durable `ROADMAP.md`, kept current this way, is also what lets a fresh
thread — or the same thread after a context reset — pick up a project
correctly without re-deriving status from git history or guessing. Never
trust memory or a prior summary over what the file currently says; if they
disagree, the file is right and the summary is stale.

### The fix → verify → report → wait loop

For each batch of work: fix it, verify it live per Part 12, update
`ROADMAP.md`, report what changed and what's still open, then wait for the
next explicit instruction. Don't chain into the next unrelated task just
because the current one is done — even under a standing "work without
stopping for clarifying questions" instruction, a completed batch is a
natural checkpoint to report back at, not a reason to keep going unprompted
into a different part of the list.

### When to ask vs. when to act and flag

Ask, and wait for an answer, when: a value genuinely isn't in the Figma file
and isn't safely inferrable from Part 4's decision tree (a missing link
destination, an ambiguous crop position, which of two conflicting real
values is correct) — **and** the cost of guessing wrong is high (a business
fact, a legal page, a phone number). Otherwise, make the reasonable call,
flag it clearly in-code and in `ROADMAP.md`, and keep moving — re-litigating
every small judgment call in chat is slower than fixing a wrong one later
once flagged. The distinguishing question: "if I guess wrong here, is that
a five-minute fix once someone notices, or a real business risk?"

---

## Part 15 — Definition of done (per page, and for the whole migration, before calling it launch-ready)

- Every section passed the Part 12 verification loop — 1920px and 375px,
  checked live against its own Figma screenshot, computed values read where
  a screenshot alone can't confirm it, interactive elements actually
  exercised, not just visually confirmed.
- Every page works at mobile, tablet, and desktop — measured, not eyeballed.
- Every internal link resolves to a real page; every external link is a
  deliberate choice (no real internal page exists yet), not an oversight —
  confirmed by a real crawl (Part 13), not by spot-checking.
- A full site crawl shows no duplicate titles, no duplicate H1s, and no
  unexplained cluster of high-external-outlink pages (Part 13).
- Nav and footer both link to every real page that exists — checked
  explicitly, not assumed from "I added the page" (Part 0).
- Forms test-submitted, not just styled (or explicitly flagged as an open
  blocker with an owner, if no backend exists yet).
- Per-page title, description, canonical, OG image.
- `site` in the Astro config points at the real domain (or is explicitly,
  deliberately pointed elsewhere with a flagged, owned follow-up to swap it
  before DNS cutover — never silently left wrong).
- Sitemap and robots.txt resolve.
- Fonts self-hosted (Part 7), not still CDN-linked, before final handoff.
- PageSpeed run on the deployed URL, not localhost.
- No placeholder copy, no dead `href="#"` links without an explicit,
  documented reason, no fabricated schema values.
- `ROADMAP.md`'s Launch Readiness section is current, has no stale
  duplicate entries elsewhere in the file, and every remaining open item has
  an owner and is correctly marked as a blocker or not.

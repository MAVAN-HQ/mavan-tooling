# Pre-DNS gate

**No site goes to DNS until `predns.cjs` passes against its current build.** The registry is the list of every problem MAVAN has already hit on a site (mined from the memory notes, SOPs, roadmaps and backlogs, 2026-08 to 2026-11). One mistake once is tolerable. After that it is logged here with its fix and a check, and it can never ship again without being caught.

## Use it

```
node predns/predns.cjs --site ../some-site-new [--url https://staging.example] [--type migration|new-build] [--cms] [--forms] [--stage post-build|live|cutover]
```

- `--stage` is cumulative. `post-build` runs checks on `dist/` and source; `live` adds checks against the deployed staging `--url`; `cutover` adds the checks that only mean something at or just after DNS.
- `--cms` turns on Sanity entries; `--forms` turns on form entries; `--type` selects migration-only or new-build-only entries.
- Writes `inventory/predns/predns-report.json` and `.md` into the site repo, stamped with the git SHA and a hash of `dist/`. A report is only valid for the build it was made from.
- Exit 0 only if every applicable entry is `PASS`, `SIGNED`, `WAIVED` or `N/A`.

## What each result means

| Status | Meaning |
|---|---|
| PASS | the automatic check ran and found nothing |
| FAIL | the check found the problem |
| ERROR | the check could not run (missing script, no dist, bad URL): an unrun check is a failure |
| UNSIGNED | a manual entry (or the manual half of an auto entry) has no sign-off |
| SIGNED | manual entry signed in `predns-signoff.json` |
| WAIVED | explicitly waived with who/why/date; listed in every report |
| N/A | does not apply to this site (flags) |

## Sign-offs and waivers

`<site>/predns-signoff.json` (commit it with the site):

```json
{
  "PD-123": { "status": "ok", "by": "Eli", "date": "2026-11-13", "note": "evidence: the thing the entry asks for" },
  "PD-045": { "status": "waived", "by": "Eli", "date": "2026-11-13", "note": "why this is acceptable here" }
}
```

A sign-off without `by` and `date` does not count. A waiver without a note is flagged in the report as `NO REASON GIVEN`.

**Never waive an umbrella gate (PD-GATE-1/2/3).** A waived gate is not run, so every entry it covers becomes ERROR (NewEra N28 and
Glow G39, 2026-12-13: 28 entries). Let the gate run and put each decided item in its own allowlist, with the evidence:
PD-GATE-2 `inventory/predns/qa-suppressions.json`; the kit's visualKnown / evidenceKnown / skipGates, each with its reason.
A sign-off writer must also REMOVE the entries its list no longer holds (merging kept withdrawn waivers alive).

## Entry types

- **auto**: a script check (`dist-forbid`, `dist-require`, `dist-file`, `repo-forbid`, `url-status`, `url-header`, `url-body`, `gate`). Every regex check carries a planted fail/pass example and `build-registry.cjs` refuses to build the registry if the check cannot fail.
- **coveredBy** `PD-GATE-1/2/3`: the defect is caught by an umbrella gate (`scripts/test-gates.mjs`, the QA engine `qa/run.cjs`, `launch-audit.mjs` HIGH findings). A failing gate fails every entry it covers; a gate that did not run is an ERROR.
- **manual**: exact steps and the evidence to record. An entry can have a manual block in addition to auto or coveredBy: the script must pass AND a person signs the rest.

## Logging a new problem (do this in the same commit as the fix)

```
node predns/add.cjs --title "..." --class seo --severity blocker --client NewEra \
  --symptom "..." --cause "..." --fix "..." --check "how to detect it" \
  --auto '{"kind":"dist-forbid","regex":"...","scope":"text"}'      # or --manual "the step a person signs off"
```

If the problem is already in the registry: `node predns/add.cjs --client X --recurrence-of PD-123`. **A recurrence means the check was too weak; tighten it, do not just fix the site again.** `add.cjs` edits `registry.json` directly and re-renders `REGISTRY.md` (`render.cjs`). `build-registry.cjs` is only for bulk merges.

## Builds already in flight (back-port)

A new entry is only asked of a build when someone re-runs `predns.cjs` on it. `predns/inflight.json` lists the builds
still before DNS; `node predns/inflight.cjs` checks each against the CURRENT registry: entries added since its last run,
manual entries with no sign-off, and launch-day entries apart. `add.cjs` runs it after every new entry. **Tell each
listed build's thread to re-run; never sign another build's entries from your own thread.** Add a build to
`inflight.json` when its pre-DNS pass starts, remove it after cutover. (2026-12-08: about 20 entries added by
other builds after one build's pass were never asked of it; one, old upload URLs 404 at DNS, surfaced only on a manual re-run.)

## Proving the gate itself

`node predns/selftest.cjs` plants a defect per check type and confirms each is caught, a clean site passes, unsigned manual entries block, and unknown check kinds are errors. Run it before trusting a change to `predns.cjs`.

## Files

- `registry.json`: the entries. `REGISTRY.md`: readable version by class.
- `predns.cjs` runner, `add.cjs` logger, `build-registry.cjs` bulk merge + validation, `selftest.cjs`, `gates/launch-audit-high.cjs` (wrapper that makes the launch audit able to fail).
- `gates/parity-dist.cjs`: static checks for parity-starter builds (2026-12-13: sticky, anim-devices, tab-titles, page-css, body-classes, defer-data-scripts, renamed-classes added) (`_source` capture, `_tools`, `dist`), one `--check` per entry; `--selftest` plants each defect. Every check, and every dist gate here, exits 2 on an empty input: a gate that passes on nothing is a failure (Dr. Chow C9). `selftest-gates.cjs` runs both proofs.

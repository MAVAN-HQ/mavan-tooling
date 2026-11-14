# MAVAN Tooling — Project Instructions

This repo holds shared, versioned setup tooling used across all MAVAN site
projects (see [`README.md`](./README.md) for the full rationale and the
Phase A / Phase B model).

## Pre-DNS registry (standing rule, set by Eli 2026-11-13)

`predns/` is the master list of every problem MAVAN has hit on a site, each with a check or a signed
manual step. **No site goes to DNS until `node predns/predns.cjs --site <repo>` passes on the build that
will go live.** See `predns/README.md`.

- **Log every fixed bug.** In the same commit as the fix, run `node predns/add.cjs ...` (new problem) or
  `--recurrence-of PD-nnn` (a repeat). A regex check must come with a `--selftest` that proves it can fail.
- **A repeat means the check was too weak.** Tighten it; do not just fix the site again.
- Never mark an audit done from the registry alone: it records what we have already seen, not everything
  that can go wrong. The audit protocol entries (class `process`, titles starting "Audit protocol:") must be signed.
- Before trusting a change to `predns.cjs`, run `node predns/selftest.cjs` (and `node qa/selftest.cjs` for the QA engine).

## Working in this repo

- This is infrastructure, not a client site — changes here affect every
  future MAVAN project's bootstrap process, not just one site. Treat edits
  with the same shared-component caution as a shared Astro component: a
  change here is never scoped to just the current task.
- Test changes to `bootstrap-check.ps1` by actually running it, including
  deliberately breaking a check (e.g. temporarily unsetting Git identity)
  and confirming it fails with a clear, correct message — then restoring
  state. Don't assume a script edit is correct just because it looks right.
- Keep the script honest: self-heal only what's genuinely safe to
  self-heal (missing/outdated software via winget). Never auto-generate a
  Git identity or otherwise invent values that must come from a human.
- winget's CLI output format is not a stable, well-documented contract
  (column spacing and exit codes have been observed to behave
  inconsistently). Prefer matching on known output phrases over trusting
  exit codes literally — see the comments in `bootstrap-check.ps1` for
  specifics already worked out.

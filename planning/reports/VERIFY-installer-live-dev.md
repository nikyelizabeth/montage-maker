# VERIFY-installer-live-dev

Agent: cursor
Result: waiting
Release: 1.6.22
Date: 2026-11-21

## Journey / goal
Live NSIS + vault verify for the separate DEV identity only. Not started.

## Why waiting
Depends: `1.6.22 cut (R-release-1.6.22 published first)` is not met.

Evidence:
- `gh release list --repo nikyelizabeth/montage-maker-releases --limit 15` shows latest milestone `Montage Maker 1.6.21` (Draft, `v1.6.21`). No `v1.6.22` / `Montage Maker 1.6.22` row.
- `planning/parked/A-R-release-1.6.22-20261121-045902.md` exists with `Status: blocked` / Id `R-release-1.6.22` (runner-only publish; not executed).
- No `planning/reports/R-release-1.6.22.md` and no `planning/release-result.md`.
- develop HEAD: `0e9d275ca` `PREP-1.6.22: version 1.6.22, What's new Shared layers section, report (Claude)` — PREP/QA done, cut not published.

## Steps run
None of steps 0–6. No build, install, launch, uninstall, registry write, or release-repo touch. Must-not-touch paths left alone.

## Dirty tree on entry (not committed)
`git status --short` had **685** dirty paths on entry (docs shots/journeys/health, planning/app shots & checks, untracked journey results, etc.). Listed in this report only; none of those paths were staged or committed by this session.

## Follow-up
Re-run when R-release-1.6.22 has published (report `planning/reports/R-release-1.6.22.md` and/or a `v1.6.22` release on the private releases repo). Then execute steps 0–6 exactly.

## Not done
Steps 0–6 (PRECHECK through guard check).

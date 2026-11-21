# VERIFY-installer-live-dev

Agent: cursor
Result: waiting
Release: 1.6.22
Date: 2026-11-21 (re-check)

## Journey / goal
Live NSIS + vault verify for the separate DEV identity only. Not started.

## Why waiting
Depends: `1.6.22 cut (R-release-1.6.22 published first)` is not met (2nd session re-check).

Evidence (this session):
- `gh release list --repo nikyelizabeth/montage-maker-releases --limit 8` — latest milestone is `Montage Maker 1.6.21` (Draft, `v1.6.21`, 2026-11-21T05:52:52Z). No `v1.6.22` / `Montage Maker 1.6.22` row.
- `planning/parked/A-R-release-1.6.22-20261121-045902.md` still present: `Status: blocked` / Id `R-release-1.6.22` (runner-only; not executed).
- No `planning/reports/R-release-1.6.22.md`.
- `planning/release-result.md` exists and reads: **Release 1.6.22 STOPPED: The stable Montage Maker app is still running after 10 minutes; close it so the backup is consistent.** (Time: 2026-11-21 04:59). Cut did not complete.
- develop HEAD before this commit: `b85081a29` `VERIFY-installer-live-dev: record waiting STATE sha (cursor)`; PREP/QA for 1.6.22 already on history (`0e9d275ca` / `3a8e809b7`).

## Steps run
None of steps 0–6. No build, install, launch, uninstall, registry write, or release-repo touch. Must-not-touch paths left alone.

## Dirty tree on entry (not committed)
`git status --short` had **684** dirty entry paths on entry (docs shots/journeys/health, planning/app shots & checks, etc.). Listed in this report only; none of those paths were staged or committed by this session.

## Follow-up
Manager rule: second `Result: waiting` on the same task → move to queue-hold until R-release-1.6.22 publishes. Re-queue when `planning/reports/R-release-1.6.22.md` and/or a `v1.6.22` release exists on the private releases repo, then execute steps 0–6 exactly. Owner may need to close stable Montage Maker so release-auto can finish the cut.

## Not done
Steps 0–6 (PRECHECK through guard check).

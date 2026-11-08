# Task

Status: queued
Model: sonnet
Id: QA-1.6.8

## Goal
QA gate for release 1.6.8 DAW plugins and precision editing (end-of-release validation). Reviewers: `qa-engineer` and `senior-engineer` (both read-only; give them the test and typecheck output, they do not run commands).

## Scope
- Addendum section 7 criteria that apply to 1.6.8: plugin hosting (representative VST3 instruments and effects, state restore, scan-failure survival, missing plugins without corruption); latency measurement (DAW-E6); automation sample accuracy (DAW-E7); detached plugin editors across monitors (DAW-E5, slice); time stretch and pitch under quality modes (DAW-E9).
- Journeys from section 0D that apply: journey 2 (video-only: no plugin scan, no devices probed, no blocking at startup) and journey 6 slice (plugin editor detached and restored), journey 7 (old project loads and exports without data loss).
- Release blockers (any failure stops the release): recording loss, encryption leakage (plugin state blobs, scan cache, derived audio), plugin security (no Library keys or other-profile files reach a plugin or scanner), corrupt projects (missing plugin or corrupt blob).
- Platform results labelled tested vs unverified: Windows (tested on the dev machine); macOS AU and Linux LV2 are unverified (no runner). CLAP: unverified.
- Feature matrix (`docs/DAW-FEATURE-MATRIX.md`) updated to implemented / tested / partial / planned; no mock labelled complete.

## Checks
- `npm run typecheck`, full `npm test`, `npm run build`, one smoke start of the built app on the isolated instance.
- The in-app checks listed in DAW-E2, E4, E5, E6, E7, E9 (their screenshots).

## Verdict
Pass / fail per criterion, release blockers first. Write `planning/reports/QA-1.6.8.md`.

## Rules
- Never touch the stable 1.2.0 checkout or real user data.
- Commit rule: when the QA is done, commit any docs change on develop with a message in the style of git log ("1.6.8 QA: QA-1.6.8 ..."), after the relevant tests pass. Never leave finished work uncommitted.

Platform quality (owner 2026-11-05 22:15; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt PQ-5): also gate the Linux and macOS artifacts: CI unit + native tests and launch smoke pass per platform; the 3590 safeStorage guard tests pass (security blocker); labels "Linux (beta)" / "macOS (unsigned beta)" present; results marked tested (CI) vs unverified (no real hardware). A critical/high data-loss or security bug blocks that platform's upload, and Windows too if it is in shared code.




Release split (owner 2026-11-06 02:21, smaller releases): 1.6.8 = plugin scanning, hosting, state/missing recovery, plugin editor windows (DAW-E2..E5), mixer strip inserts/sends/GR/phase/width (MX-5), Linux safeStorage guard + Linux and macOS packaging/publishing (PQ-5, 3552-3554). Gate only these; DAW-E6..E10, MU-2 and MX-2 moved to 1.6.9.

Mixer (owner 2026-11-06): also gate MX-5 (3551).

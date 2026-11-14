## STATE (updated 2026-11-14 by claude)
Last commit: see git log (QA-1.6.11 report commit)
Done: QA run complete, verdict FAIL (qa:ui 8 blocking high, health:check 19 new regressions)
Next action: run queue/3600os2e-FIX-QA-1.6.11-ui-gate.md, then re-run QA as QA-1.6.11b
Failing: npm run qa:ui (design-tokens lint, browser real OS clicks, settings visual 1920x1080); npm run health:check
Files in progress (uncommitted): none

# Task

Status: done
Depends: 3600os2d-UX-public-safe-gif-convert (must be done first)
Model: sonnet
Id: QA-1.6.11

## Goal
QA gate for release 1.6.11 DAW plugins and precision editing (end-of-release validation). Reviewers: `qa-engineer` and `senior-engineer` (both read-only; give them the test and typecheck output, they do not run commands).

## Scope
- Addendum section 7 criteria that apply to 1.6.11: plugin hosting (representative VST3 instruments and effects, state restore, scan-failure survival, missing plugins without corruption); latency measurement (DAW-E6); automation sample accuracy (DAW-E7); detached plugin editors across monitors (DAW-E5, slice); time stretch and pitch under quality modes (DAW-E9).
- Journeys from section 0D that apply: journey 2 (video-only: no plugin scan, no devices probed, no blocking at startup) and journey 6 slice (plugin editor detached and restored), journey 7 (old project loads and exports without data loss).
- Release blockers (any failure stops the release): recording loss, encryption leakage (plugin state blobs, scan cache, derived audio), plugin security (no Library keys or other-profile files reach a plugin or scanner), corrupt projects (missing plugin or corrupt blob).
- Platform results labelled tested vs unverified: Windows (tested on the dev machine); macOS AU and Linux LV2 are unverified (no runner). CLAP: unverified.
- Feature matrix (`docs/DAW-FEATURE-MATRIX.md`) updated to implemented / tested / partial / planned; no mock labelled complete.

- UI gate (owner 2026-11-07, UX-ui-qa-gate): run `npm run qa:ui` (full, not `--static`) and copy planning/reports/qa-ui-<version>.md into the QA report; a critical/high failure or untested high-severity check blocks the release.

## Checks
- `npm run typecheck`, full `npm test`, `npm run build`, one smoke start of the built app on the isolated instance.
- The in-app checks listed in DAW-E2, E4, E5, E6, E7, E9 (their screenshots).

## Verdict
Pass / fail per criterion, release blockers first. Write `planning/reports/QA-1.6.11.md`.

## Rules
- Never touch the stable 1.2.0 checkout or real user data.
- Commit rule: when the QA is done, commit any docs change on develop with a message in the style of git log ("1.6.11 QA: QA-1.6.11 ..."), after the relevant tests pass. Never leave finished work uncommitted.

Platform quality (owner 2026-11-05 22:15; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt PQ-5): also gate the Linux and macOS artifacts: CI unit + native tests and launch smoke pass per platform; the 3590 safeStorage guard tests pass (security blocker); labels "Linux (beta)" / "macOS (unsigned beta)" present; results marked tested (CI) vs unverified (no real hardware). A critical/high data-loss or security bug blocks that platform's upload, and Windows too if it is in shared code.

Mixer (owner 2026-11-06; planning/roadmap/ADDENDUM-AUDIO-MIXER-2026-11-06.txt): also gate MX-2 (3586: monitoring off by default, no feedback loop, latency shown, cue mix + talkback work) (MX-5 was gated in 1.6.10).

Music extras (owner 2026-11-06; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt): also gate MU-2 MPE (3576).


Release split (owner 2026-11-06 02:21, smaller releases): 1.6.11 = DAW-E6 latency/CPU/PDC, E7 automation, E8 MIDI learn, MU-2 MPE (3576), E9 time-stretch/pitch, E10 vocal comping, MX-2 monitoring/cue mixes/talkback (3586). Gate only these (the plugin hosting, MX-5 and Linux/macOS items were gated in 1.6.10; re-run their regression tests).

Connected suite (owner 2026-11-06): also gate ST-4 Ableton Link (3587) and ST-6 MIDI clock/MTC (3587b).

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): run `npm run audit:release` (PQ-8: block on unaddressed critical/high reachable in the shipped app) and `npm run bench:budgets` (PQ-9: block on regressions beyond tolerance unless justified with a queued follow-up). If either script does not exist yet in this release, record "not yet available" and do not block on it.

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt RH-1): run `npm run drill:restore` and `npm run drill:crash` (fixed seeds) as release blockers once they exist (3421/3423 create them); a data-loss or corruption finding is a critical blocker.


## Runner 2026-11-12T22:20:54: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


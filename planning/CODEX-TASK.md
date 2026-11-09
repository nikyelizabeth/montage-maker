## STATE (updated 2026-11-09 by Claude)
Last commit: see git log (WJ-journey-harness)
Done: runner, stage-4 harness, MM_TEST_PICK_MEDIA hook, docs, report; npm run journeys 5/5 possible
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: WJ-journey-harness
Release: 1.6.9

## Goal
WJ-2 foundation, after 3460. Extend the existing app-check harness with a journey runner (`npm run journeys`): runs each journey's currently possible stages from docs/journeys/*.md as scripted end-to-end steps with real save/close/reopen, content-hash checks, crash/xrun counters, a workaround log and timing; writes docs/journeys/results/<version>.json + md and updates the Journeys table in docs/HEALTH.md. Implement J1 Musician stages 1-3, 4 and 8 now (others recorded "not yet available"). Wire into the QA gate as WJ-3 (block on a regression of a previously passing stage).
Acceptance: `npm run journeys` passes J1 available stages on this PC with output quoted; full suites still pass.
## Rules
Preserve every function; reuse app-check, soak and fixture tooling; tests; one commit; never touch master/tags/main checkout.


RH-4 acceptance preservation: read applicable DAW-v2, AUDIO-MIXER, MUSIC-EXTRAS, PLATFORM-QUALITY, RELEASE-HYGIENE, MAINTAINABILITY, UX-SYSTEM, CREATOR-JOURNEYS and HELP-AND-CODECS addenda in planning/roadmap. These add acceptance, never replace original scope: real protected save/reopen, unchanged video-only engine behavior, native RT isolation, restore drills, truthful journey evidence, proportional checks and current help for exposed features. Scope stays the current release map; later features remain behind gates.

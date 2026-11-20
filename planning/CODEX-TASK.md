## STATE (updated 2026-11-20 by Claude)
Last commit: see git log (FIX-QA-1.6.17-journey-flakes)
Done: diagnostics, armed retry, MIDI poll 20 s, File menu retry, 3 green journeys runs
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task
Id: FIX-QA-1.6.17-journey-flakes
Status: done
Model: sonnet
Agents: claude-opus,claude,cursor
Release: 1.6.17
Lane: A
Size: small
Depends: QA-1.6.17-rerun
Owns: planning/app/checks/j1-stage4-footage.mjs; planning/app/checks/daw-d18-journey.mjs; planning/app/checks/combined-e2e.mjs; docs/FLAKY.md; planning/reports/FIX-QA-1.6.17-journey-flakes.md; planning/CODEX-TASK.md; planning/CODEX-LOG.md
Must-not-touch: product code unless a real race is proven (then stop and write a HIGH finding)

# Do
Two first-minute journey checks failed intermittently in QA-1.6.17-rerun (see docs/FLAKY.md "journeys harness start-of-journey timing"): (1) j1-stage4 "song has a recorded MIDI clip of 3 notes" (12 s poll), (2) reference production "[1] test interface opened, two audio inputs armed" got `{"d":true,"c":false,"a":false,"b":false}`.

1. Add diagnostics: on failure log the armed state, the take list and any `.mmrec`/take files left in scratch. Done when a forced failure prints them.
2. Decide harness race vs product race for (2): is "armed" read before the arm op settled? Wait on the armed state with an event/poll of >= 20 s. If the product arms only one input after the call returned ok, that is a HIGH recording-adjacent finding: stop, write it, keep the check strict.
3. Run `npm run journeys` 3 times; quote the results. Done when 3/3 are fully green or a product race is reported.

## Manager decisions
PREP-1.6.17 depends on this Id (qa-engineer asked for an explanation of the flakes before release). Never loosen a check to pass; only wait longer for a settled state.

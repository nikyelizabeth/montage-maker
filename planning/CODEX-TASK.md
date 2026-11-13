## STATE (updated 2026-11-12 by Claude)
Last commit: (this commit) 1.6.11 sync: ST4-ableton-link
Done: licence check (GPLv2+, needs owner, adapter deferred), tempoSync interface + simulated peers + tests
Next action: none; Link adapter waits for the owner's Ableton licence decision (DEFERRED-FEATURES row)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: ST4-ableton-link

## Goal
ST-4 from planning/roadmap/ADDENDUM-CONNECTED-SUITE-2026-11-06.txt (release 1.6.11): Ableton Link tempo/beat/phase sync with other apps and devices on the local network, using the open-source Link SDK after a licence check recorded in planning/roadmap/AUDIO-LICENCES-2026-11-04.md (if the licence is incompatible with the app's licensing, stop that part and log "needs owner").
## Rules
Off by default; explicit enable; real-time safe; peer count shown; network only on the local subnet; tests with simulated peers for tempo/phase convergence.
Commit rule: when done, commit on develop ("1.6.11 sync: <Id> ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted.


## Owner decision 2026-11-06 20:54 PT (binding)
Read planning/roadmap/DECISION-2026-11-06-licensing-split.md sections 2 and 4 first: keep the sync architecture; no GPL Link code in a proprietary build without licensing review + agreement; adapter off by default or deferred (DEFERRED-FEATURES.md); record Ableton's licensing contact and terms; no financial commitment.

# Task

Status: queued
Model: sonnet
Id: ST4-ableton-link

## Goal
ST-4 from planning/roadmap/ADDENDUM-CONNECTED-SUITE-2026-11-06.txt (release 1.6.11): Ableton Link tempo/beat/phase sync with other apps and devices on the local network, using the open-source Link SDK after a licence check recorded in planning/roadmap/AUDIO-LICENCES-2026-11-04.md (if the licence is incompatible with the app's licensing, stop that part and log "needs owner").
## Rules
Off by default; explicit enable; real-time safe; peer count shown; network only on the local subnet; tests with simulated peers for tempo/phase convergence.
Commit rule: when done, commit on develop ("1.6.11 sync: <Id> ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted.

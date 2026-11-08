# Task

Status: queued
Model: sonnet
Id: ST6-midi-clock-mtc

## Goal
ST-6 from planning/roadmap/ADDENDUM-CONNECTED-SUITE-2026-11-06.txt (release 1.6.11): send and receive MIDI clock (24 ppqn, start/stop/continue, song position) and MIDI Time Code (quarter-frame + full-frame) to sync with external gear; leader/follower modes; jitter smoothing.
## Rules
Real-time safe; deterministic fixtures for drift and jitter; chase behaviour documented; works with the 1.6.7 MIDI device layer.
Commit rule: when done, commit on develop ("1.6.11 sync: <Id> ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted.

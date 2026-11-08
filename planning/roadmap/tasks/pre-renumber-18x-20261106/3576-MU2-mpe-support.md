# Task

Status: queued
Model: sonnet
Id: MU2-mpe-support

## Goal
MU-2 from planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt (release 1.6.11): MPE input (per-note pitch bend, pressure, slide; MPE zones), recording and editing per-note expression lanes in the piano roll, and passing MPE to built-in instruments and MPE-capable VST3 plugins (DAW-E3). Non-MPE devices unaffected.
## Rules
Real-time safe; deterministic MIDI fixtures for tests; project format change follows PQ-2 (formatVersion, migration with backup). UI check of expression lanes at 1280x800.
Commit rule: when done, commit on develop ("1.6.11 midi: MU2-mpe-support ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted.

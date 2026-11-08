# Task

Status: queued
Model: haiku
Id: MX5-strip-inserts-sends-gr

## Goal
MX-5 from planning/roadmap/ADDENDUM-AUDIO-MIXER-2026-11-06.txt (release 1.6.10): show insert and send slots on each mixer strip (add, bypass, reorder, open editor; reusing the C8 insert chain and DAW-E3/E5), gain-reduction meters for built-in compressors and plugins that report it, and phase-invert and stereo-width controls per channel (applied in the audio service, automatable).
## Rules
Reuse the existing mixer UI and docking; no new window framework. Tests for phase/width DSP against fixtures; UI checks at 1280x800. If any part needs audio-thread changes beyond a parameter, mark it and do that part on sonnet.
Commit rule: when done, commit on develop ("1.6.10 mixer: <Id> ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted.

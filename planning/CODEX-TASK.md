## STATE (updated 2026-11-10T18:00 by claude)
Last commit: (this commit) 1.6.10 mixer: MX5-strip-inserts-sends-gr checkpoint 0 (stereo width reference maths + fixtures), follow-ups queued
Done: stereo width reference maths (src/shared/music/stereoWidth.ts) and 6 fixture tests; code audit of existing mixer insert/polarity/GR state
Next action: none in this task; remainder is planning/queue/MX5a (GR meters, Sonnet), planning/queue/MX5c + MX5c1 review (insert/send slots UI, Opus), planning/queue-gated/MX5b (width model + native, G4 gate, Sonnet)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: haiku
Id: MX5-strip-inserts-sends-gr

## Goal
MX-5 from planning/roadmap/ADDENDUM-AUDIO-MIXER-2026-11-06.txt (release 1.6.10): show insert and send slots on each mixer strip (add, bypass, reorder, open editor; reusing the C8 insert chain and DAW-E3/E5), gain-reduction meters for built-in compressors and plugins that report it, and phase-invert and stereo-width controls per channel (applied in the audio service, automatable).
## Rules
Reuse the existing mixer UI and docking; no new window framework. Tests for phase/width DSP against fixtures; UI checks at 1280x800. If any part needs audio-thread changes beyond a parameter, mark it and do that part on sonnet.
Commit rule: when done, commit on develop ("1.6.10 mixer: <Id> ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted.

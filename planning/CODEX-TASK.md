## STATE (updated 2026-11-12 by Claude)
Last commit: (this commit) 1.6.11 midi: MU2-mpe-support cp2 MPE zone config from recorded events
Done: cp1 src/shared/music/mpe.ts (zones, RPN-6 config message, per-note expression lanes from existing events, encoders) + test/mpe.test.ts 5/5; cp2 mpeConfigFromEvents (RPN 6 parsed from recorded CC events; buildMidiTake already records per-channel bend/pressure/CC74 so no capture change needed) + test/mpeCapture.test.ts 2/2
Next action: cp3 piano-roll expression lanes UI (1280x800; grep Grep for the piano roll component, read only around it), then piano-roll expression lanes UI (1280x800), cp4 pass MPE to built-in instruments and VST3 (DAW-E3), cp5 project-format/PQ-2 only if lanes need a stored field
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: MU2-mpe-support

## Goal
MU-2 from planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt (release 1.6.11): MPE input (per-note pitch bend, pressure, slide; MPE zones), recording and editing per-note expression lanes in the piano roll, and passing MPE to built-in instruments and MPE-capable VST3 plugins (DAW-E3). Non-MPE devices unaffected.
## Rules
Real-time safe; deterministic MIDI fixtures for tests; project format change follows PQ-2 (formatVersion, migration with backup). UI check of expression lanes at 1280x800.
Commit rule: when done, commit on develop ("1.6.11 midi: MU2-mpe-support ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted.

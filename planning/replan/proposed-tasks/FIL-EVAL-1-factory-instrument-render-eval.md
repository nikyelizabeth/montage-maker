# Task (PROPOSED — not queued; manager places on Lane B after content staging exists)

Status: proposed
Model: sonnet
Agents: claude, cursor
Id: FIL-EVAL-1-factory-instrument-render-eval
Release: music / factory library (proposal)
Lane: B (native + harness; QUIET when measuring CPU)
Size: large
Depends: FIL-FACTORY-1 content staging OR temporary staging outside repo; Music Studio sampler/synth path; owner 2026-11-10 00:52 auto-eval (no manual S49 play)
Owns: test or planning/app eval scripts, planning/reports/FIL-EVAL-1-*.md, local audition clips (gitignored if large)
Must-not-touch: stable data; committing multi-MB WAVs; S49 manual play requirements
Tests: scripted MIDI render through real engine; typecheck for any new TS helpers

# Goal
Evaluate every factory (and candidate pack) instrument **automatically** through Music Studio: chromatic range sweep, velocity 1–127 per zone, held notes for sustain/loop seams, CC64, fast repeats for RR, 64-voice polyphony stress; measure LUFS/peak consistency, pitch (cents), loop clicks, release tails, load time, RAM, CPU, voice count. Short local audition clips + listening notes. S49 = MIDI enumerate only.

## Checkpoints
1. Harness/script drives sampler/synth path with fixed MIDI fixtures; writes metrics JSON. Done when: one instrument run quoted end-to-end.
2. Batch all factory instruments; table of pass/warn/fail. Done when: report committed; large clips not committed.
3. Feed FIL-SAMPLER-2 / FIL-FACTORY-1 trim decisions. Done when: ranked defects list.

## Manager decisions already made
- Skip hands-on S49 testing (owner 00:52).
- Lane C research marked this DEFERRED.

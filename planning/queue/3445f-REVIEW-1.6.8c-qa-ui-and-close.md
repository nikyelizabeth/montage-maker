# Task

Status: queued
Model: sonnet
Id: REVIEW-1.6.8c
Release: 1.6.8
Lane: A
Size: medium
Depends: REVIEW-1.6.8b (CP1, CP2, CP3, CP5 done), FIX-shared-dialog-fidelity
Owns: planning/reports, docs/FLAKY.md, src (small fixes only)
Must-not-touch: planning/SIGNOFF files, runner scripts

# Goal
Finish REVIEW-1.6.8: the parts REVIEW-1.6.8b did not reach (see planning/reports/REVIEW-1.6.8b.md).

## Checkpoints
1. `npm run qa:ui` (full, default mode) hung in 1.6.8b: it wrote 169 screenshots in the first minute, then printed "harness running N s, 169 screenshots so far" for 10+ minutes with no results.json (it deletes planning/app/shots/qa-ui/results.json at start). First find where it stalls (scripts/qa-ui/run.mjs, harness log), fix or run the narrower `npm run qa:ui -- pr` form that finished in UX-qa-ui-pr-baselines (725 pass, 0 fail). Done when two foreground runs show 0 visual fail, or the flake is recorded in docs/FLAKY.md. Run in the foreground with a timeout; never leave it in the background. After each run restore tracked qa-ui PNGs you did not mean to change (they are overwritten in place).
2. senior-engineer once for the MIDI input / lock-screen IPC surface (brief: MidiPortInput.h, src/main/index.ts:1313,1321; earlier reads found nothing). Then qa-engineer once at the end. Never in parallel.
3. Full `npm test` and `npm run build`; then set REVIEW-1.6.8 done in the report.

## Manager decisions already made
- Dialog fidelity highs D1-D4 are queued as 3445e; they do not block the review's other checkpoints.
- Protected-writer audit and native RT audit are finished (no findings); do not redo them.

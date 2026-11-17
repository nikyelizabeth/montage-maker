## STATE (updated 2026-11-17T13:20:00Z by cursor)
Last commit: 503ac5b59 + (final report commit)
Done: all four checkpoints; typecheck clean; burnDataDiscIpc 4/4; resamplingRecord 12/12; mm-rec-test all passed; full npm test 5759/5749/0 fail/10 skip; test:native 128/126/0 fail/2 skip; build ok; report + log
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none after final commit

Status: done
Model: sonnet
Agents: cursor,claude
Id: REVIEW-1.6.12b-fixes
Release: 1.6.12
Lane: A
Size: small
Depends: REVIEW-1.6.12
Owns: src/main/burnDataDiscIpcCore.ts; native/audio-service/src/RtEngine.h (setRecordTaps only); test/resamplingRecord*.test.ts; docs/help (hardware insert page)
Must-not-touch: docs/automation/exposed-commands.json; stable install
Patent: none known
Tests: targeted tests for each touched file; native: rec_test only; full npm test once before the last commit

# Goal
Fix the small findings of planning/reports/REVIEW-1.6.12.md in one task.

## Checkpoints
1. (finding 3) Re-check the protected-project gate in `disc:data:burn` immediately before the burn starts. Done when a test shows a project that became protected after the dialog is refused.
2. (finding 4) Add a test that a take of an internal source (bus/master) in a protected project is sealed by RecordingStore. If it is not sealed, fix it (high). Done when the test passes.
3. (finding 5) In `setRecordTaps`, store `recSilence` before `recTap` and use release on both. Done when rec_test passes.
4. (finding 2) Help page for hardware inserts: warn to lower the monitor level before pinging. Done when the page has the line.

## Manager decisions
- Finding 1 (`music.mixAb` in the automation allow-list): manager confirms at QA-1.6.12; do not edit the allow-list here.
- Second RT/native pass not covered yet: surround, multiband, de-esser, sidechain, VCA/macros, modulation, CLAP host, CD/DDP mastering. Cover in QA-1.6.12.

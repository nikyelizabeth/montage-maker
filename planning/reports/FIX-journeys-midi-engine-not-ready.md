# FIX-journeys-midi-engine-not-ready
Agent: Claude
Result: done (not reproducible; no code change)

## Journey status
`npm run journeys` on current develop (2e4a88fdf): J1 stages 1-3 d18 journey 45/45, stage 4 22/22, reference production 58/58, "J1 Musician: 5 passing / 5 possible / 8 total". No REGRESSION line, no FAIL line.

## Cause
The "The audio engine is not ready" label comes from `src/shared/commands.ts` (`audio-engine` gate: `audioEngineReady === false`). The check (`planning/app/checks/daw-d18-journey.mjs:171`) polls the Record MIDI button until enabled, so it fails only when the audio service takes longer than the poll to reach `ready`. In the FIX-QA-1.6.19 cp4 run the PC was loaded by other lane work; in this run the same checks passed (song recorded 3 MIDI notes in stage 4). No code regression found; the check was not weakened.

## Not changed
No source or check edits. Results files for 1.6.17-1.6.20 are untracked output of the runner; left uncommitted.

## Follow-up
If it recurs, make the check wait for `transport-play` enabled before step 2 (as `reopenChecks` already does at line 134). Not done now because the failure is not reproduced.

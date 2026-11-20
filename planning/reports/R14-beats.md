# R14-beats
Agent: Claude
Result: partial

## Done (commit 71200c0d8)
- `detectBeatStructure` in src/shared/music/musicDetect.ts: onsets (peaks of the existing spectral-flux strength) and bar downbeats (beats grouped in beatsPerBar, phase = largest mean onset strength). Published-method forms only (patent checklist E); no cache change (MusicDetection untouched).
- src/shared/music/beatSnap.ts: snap units off/onset/beat/half-bar/bar with tolerance, manual correction edits (moveBeat, addBeat, removeBeat, setDownbeatAt). Pure.
- test/beatSnap.test.ts: 6 tests.

## Evidence
- `node --import ./test/ts-hooks.mjs --test test/beatSnap.test.ts`: tests 6, pass 6, fail 0. Fixture output: "downbeats phase 0: 11/12 within 25 ms, confidence 0.256", "phase 2: 12/12 within 25 ms, confidence 0.257".
- `npm run typecheck`: clean.
- Full npm test / build NOT run (not the last commit of the task).

## Not done (follow-up queue/0200a1b-R14-beats-overlay-import.md)
Store persistence of onsets/downbeats/corrections, overlay UI, import auto-detect, help + COVERAGE, lawyer-packet append, harness shots.

## Decisions
- Downbeat confidence is low on log-compressed flux (0.26 for a 3.6x accent); threshold 0.15 separates it from flat clicks. Shown as "uncertain" chip in the UI task.
- Depends R14-analysis-NF6 is `partial` (detectors/cache/corrections done; its UI is queue 0200a2): treated as met for the pure logic used here.

## STATE (updated 2026-11-09 by claude)
Last commit: (this commit) 1.6.9 DAW-D17c checkpoint 4 MIDI stems test
Done: cp4 (test/audioStems.test.ts 1/1)
Next action: cp1-3 moved to queue/3459c-DAW-D17d (native null test, protected scan, harness shots)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: DAW-D17c
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: medium
Depends: DAW-D17b
Owns: test/audioEncode.test.ts, test/audioStems.test.ts, planning/app/checks/, docs/help/music/export-wav.md, docs/help/music/images/, docs/DAW-FEATURE-MATRIX.md, src/main/audioPlaybackIpc.ts, src/renderer/src/components/music/RenderMixDialog.tsx
Must-not-touch: native audio callback code, stable data

## Goal
Evidence for DAW-D17b stems (code landed in D17b: `planStems`/`stemSection` in src/shared/audioRender.ts, `AudioRenderJobs.addBatch`, `RenderRequest.stems`, handler branch in `audio:render:start` using a folder dialog / `MM_TEST_STEMS_DIR` test hook, Files selector in RenderMixDialog).

## Checkpoints
1. Native null test (via `planning/hw.ps1 test-native` or a harness check): two audio tracks with known tones and one aux send; render the mix and each stem at 24-bit with no master processing; sum of stems equals the mix within 1 LSB. Done when: the test prints the max difference. Decide whether solo keeps a group bus audible when only its child is soloed (stemSection soloes only source tracks) and fix `stemSection` if the null test shows otherwise.
2. Protected plaintext scan: render stems for a protected project with the harness; list folder + temp; every file is `.mmenc`, decrypt with the domain key only. Done when: test passes.
3. Harness (`MM_TEST_STEMS_DIR`): drive Mix-as dialog to Stems, 1366x768 and 1440x900, mirage + light shots (Read them), one real stem export per format WAV/AIFF/FLAC/MP3 and one mix export per format on the harness song; probe duration, channels, title tag; copy a screenshot into the help page with `npm run help:shot`. Done when: harness check passes and the help page shows the screenshot.
4. Reconcile with `viaInstruments`: MIDI-only track stem renders only that instrument (check `buildInstrumentScore` honours the soloed variant). Done when: test.

## Manager decisions
- Stems solo only source tracks; group buses/aux returns stay in the path (decided in D17b).
- Cancel of any stem cancels the batch and deletes finished stems; a failure cancels queued stems and keeps finished ones.
- Sample-rate conversion stays out of scope.

## STATE (updated 2026-11-09 by Claude)
Last commit: (this commit) 1.6.9 DAW-D17d cp1 stems native null test
Done: cp1 (test/native/audioStemsNative.test.ts: max |sum(stems)-mix| = 1 LSB at 24-bit; sectionToGraph already keeps aux/group buses audible when a source track is soloed, stemSection needs no change)
Next action: cp2 protected plaintext scan of a stems render (encrypted sink per stem, only .mmenc files), then cp3 harness (MM_TEST_STEMS_DIR) with shots and help page.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: DAW-D17d
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: medium
Depends: DAW-D17c
Owns: test/audioEncode.test.ts, test/audioStems.test.ts, planning/app/checks/, docs/help/music/export-wav.md, docs/help/music/images/, docs/DAW-FEATURE-MATRIX.md, src/main/audioPlaybackIpc.ts, src/renderer/src/components/music/RenderMixDialog.tsx, src/shared/audioRender.ts
Must-not-touch: native audio callback code, stable data

## Goal
Remaining evidence for DAW-D17b stems (D17c checkpoint 4, MIDI stems, is done: test/audioStems.test.ts). Run hardware work via `planning/hw.ps1`.

## Checkpoints
1. Native null test: two audio tracks with known tones and one aux send; render mix and each stem at 24-bit, no master processing; sum of stems equals the mix within 1 LSB. Done when: the test prints the max difference. Decide whether solo keeps a group bus audible when only its child is soloed; fix `stemSection` if the null test shows otherwise.
2. Protected plaintext scan: render stems for a protected project; list folder + temp; every file is `.mmenc`, decrypt with the domain key only. Done when: the check passes.
3. Harness (`MM_TEST_STEMS_DIR`): drive Mix-as dialog to Stems, 1366x768 and 1440x900, mirage + light shots (Read them), one real stem export per WAV/AIFF/FLAC/MP3 and one mix export per format; probe duration, channels, title tag; `npm run help:shot` one screenshot into docs/help/music/export-wav.md. Done when: the check passes and the help page shows it.

## Manager decisions
- Stems solo only source tracks; group buses/aux returns stay in the path.
- Cancel of any stem cancels the batch and deletes finished stems; a failure cancels queued stems and keeps finished ones.
- Sample-rate conversion stays out of scope.
- UI change in the dialog (if any) needs a `3459c1-UIREVIEW-DAW-D17d` review file.

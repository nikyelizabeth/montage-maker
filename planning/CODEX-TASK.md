## STATE (updated 2026-11-20 by claude-opus)
Last commit: f4dd56303 FIX-FEATURE-acoustic-space-designer-ui-review (task work); this re-promotion only adds a report note
Done: cp1, cp2, cp3, cp4, cp5, UIREVIEW 221aec299, fix f4dd56303 (all on HEAD)
Next action: none. The task is done; it was re-promoted after it was finished (see the report's re-promotion note)
Failing: none (space* tests 19/19)
Files in progress (uncommitted): none from this task; planning/CODEX-LOG.md working copy is cut down (manager note in report)

# Task

Status: done
Output: 4fba4e18b, f0094097b, 2211b337e, 37907c823, f4dd56303
Model: opus
Agents: claude-opus
Id: FEATURE-acoustic-space-designer-ui
Release: 1.6.12 (owner approved 2026-11-11 19:24 PT)
Lane: A
Size: medium
Depends: FEATURE-acoustic-space-designer (cp1+cp2 on develop), FIX-FEATURE-convolution-reverb-review (3705a1a, same editor panel)
Owns: src/shared/music (spacePresets.ts, model ops for spaces), src/renderer/src/components/music/fx (ConvIrPanel + new SpaceDesigner wizard), src/renderer/src/store (space save flow), src/shared/commands.ts + commandOrganisation.ts (one command), test/, docs/help/music, planning/app/checks, planning/reports
Must-not-touch: native/third_party, native/audio-service (protocol 29 measureSweep is done), src/main/spaceIrStore.ts encryption path (reviewed + tested; change only with a new encrypted-save test)
Patent: none known (sine-sweep IR measurement is textbook, Farina 2000; convolution reverb already shipped)

## Goal
Finish the Acoustic Space Designer on top of what FEATURE-acoustic-space-designer delivered:
- done already (do not redo): `src/shared/music/spaceMeasure.ts` (sweep, deconvolution, onset, level verdict), protocol 29 `measureSweep` (native + shared), `DeviceController.measureSpace`, `src/shared/music/spacePresets.ts` (SpaceEdit/SpacePreset, applySpaceEdit, encodeWavFloat32, putSpace/removeSpace/sectionSpaces/insertWithSpace/insertSpace), `src/main/spaceIrStore.ts` + `src/main/spaceDesigner.ts`, IPC `audio:space:measure|preview|save|clear`, preload `window.api.audio.space.*`.
- this task: the project op, the picker, the wizard UI, help, harness shots.

## Checkpoints
1. Project op: `setSpaces` music op (or extend `setInserts` with `spaces`) that adds the saved IR source + the preset (and optionally points the current convolution reverb at it) as ONE undo step "Save space". Done when a unit test shows apply + undo restore sources, spaces and the insert exactly, and the protected-project migration (migrateMusicAudio) still converts a plain space IR source (test with a plain `spaces/<sha>.wav` ref).
2. Picker: ConvIrPanel lists the section's spaces (sectionSpaces) next to "Import impulse responseâ€¦"; choosing one = insertWithSpace; the current one shown (insertSpace). Done when a jsdom test picks a space and the insert plays it (convIrState kind user), and an IR source whose file is missing still falls back with the existing message.
3. Wizard "Measure a roomâ€¦" (shared Dialog + tokens, ux-guidelines; command registered for Ctrl K): steps Level check (play a short 1 s sweep at the chosen level, show recordedPeakDb + verdict none/low/ok/clipping with what to fix), Sweep (length 3/6/10 s, input channel, progress, Cancel), Result (peak overview from `audio:space:measure`, edit controls trim/length/fades/normalise/reverse/low+high cut with live `audio:space:preview`, name, Save). Also "Editâ€¦" for an imported IR file is OUT of scope here (needs a decode-to-memory path): list it under Not done. Done when a jsdom test walks the three steps with a stubbed `window.api.audio.space` and Save dispatches the op of cp1.
4. Help page docs/help/music/acoustic-space-designer.md (+ COVERAGE.md row, feature inventory row), harness check planning/app/checks/space-designer.mjs (null device with `loopbackDelayFrames` gives a real measurable "room"), screenshots 1366+1440 in all themes (all-themes gate), fidelity table in the report. Real hardware (Scarlett Solo 3rd gen loopback via hw.ps1) optional; otherwise label "hardware unverified".
5. Full npm test + build + test:native before the last commit; queue the UIREVIEW (3705c1-UIREVIEW-FEATURE-acoustic-space-designer-ui.md, template planning/templates/UIREVIEW-TEMPLATE.md).

## Manager decisions (made by FEATURE-acoustic-space-designer, keep them)
- Deconvolution runs in main (TypeScript, offline), not natively: the audio thread only plays the sweep and records (lock-free RoundTripCapture), which meets "not on the RT thread"; the native sweep generator mirrors `sweepSample` exactly (native test: max diff < 1e-6).
- The measured IR never reaches the renderer; only a 240-bucket peak overview does. It stays in main memory until saved, and is dropped on any keyring lock.
- Saved spaces are ordinary music sources: protected project/profile â†’ `mmaudio:` encrypted in memory (encryptChunked) + encrypted metadata, registered like recordings; plain â†’ `<data>/spaces/<sha256>.wav`. Content-addressed (same IR = same file).
- `MusicSection.spaces` is an optional array; unknown/malformed entries are kept and not offered (never a corrupt project). Removing a preset keeps its source.
- Mono IR per measurement (one microphone input). Stereo = two measurements combined is a later improvement, not required here.
- Video Studio has no insert chain yet: "use from all studios" means everywhere the convolution reverb exists (Music Studio, Music Video). Record Video dialogue room matching as a follow-up idea in the report, do not build an insert chain for it here.

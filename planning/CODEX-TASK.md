## STATE (updated 2026-11-07 by claude)
Last commit: (cp1 commit below) MX-4b cp1 Pan law choice on Mixer master strip
Done: cp1 (Select on master strip, command music.panLaw, inventory/command map, harness mx4b-pan-law-ui 5/5)
Next action: cp2 journey proof harness (set -6, play, save, reopen incl. protected, undo/redo, export WAV == live render, pre-MX-4 project byte-identical); then cp3 help page + docs:map + full npm test + build
Failing: none
Files in progress (uncommitted): none (pre-existing dirty: planning/CODEX-LOG.md, planning/app/checks/ux-click-count.mjs, deleted queue files, Testing/ are not mine)

# Task

Status: ready
Model: sonnet
Id: MX-4b
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: medium
Depends: MX-4 (cp1: model field, op, graph key, native mixer, tests)
Owns: src/renderer/src/components/music/ (Mixer.tsx master strip or project settings), src/renderer/src/store/musicEdits.ts, src/shared/commands.ts, docs/help/ (music page), docs/MAP.md, planning/app/checks/ (one new short check), test/panLaw*.test.ts
Must-not-touch: native/audio-service (done, tested), the law formulas (change only with the native test in rt_test.cpp testPanLaws), release scripts, queue/PAUSE

## Goal
Finish MX-4: let the user choose the project pan law and prove it end to end. DONE (commit of MX-4 cp1): `section.master.panLawDb` (0 / -3 / -4.5 / -6; absent = -3 = every older project's law, file unchanged), op `setPanLaw` (-3 removes the field; undo name "Change pan law"), graph key `panLaw` (omitted at the default, so default graphs are byte-identical), native mixer (`panGains`, tested in mm-rt-test testPanLaws and test/native/audioClipNative.test.ts), instrument and track bounce carry the law. The law applies to mono sources (instrument, MIDI, synth); stereo audio keeps its balance behaviour in every law (documented decision).

## Checkpoints (each: commit, typecheck + the named test)
1. UI: a "Pan law" choice (0 / -3 / -4.5 / -6 dB, default "-3 dB (as before)") in the Mixer master area or project music settings, shared components/tokens only, one `setPanLaw` command per change, registered in the shared command registry (Ctrl K), added to planning/reports/UI-FEATURE-INVENTORY.md. Done when: commands/uiReachability tests pass and one harness screenshot is saved.
2. Journey proof with the real app harness (isolated MONTAGE_USER_DATA under %TEMP%): set -6 dB, play, save, reopen (also a protected profile), undo/redo, export; the exported WAV equals the live render checksum, and a project saved before MX-4 still exports byte-identically at the default. Done when: the harness check passes and its output is quoted in the report.
3. Help: music help page (what a pan law is, which sources it affects, the default and why old projects are unchanged) with a real screenshot via `npm run help:shot`. `npm run docs:map`. Full `npm test` and `npm run build` before the last commit.

## Manager decisions (already made)
- Default stays -3 dB constant power so no existing mix changes; the field is absent at default.
- 0 dB = constant power scaled by sqrt(2) (centre unity, hard sides +3 dB); -6 dB linear; -4.5 dB geometric mean of the two (centre actually -4.515 dB).
- Stereo audio keeps balance behaviour in all laws; only mono sources follow the law. Live, bounce and export share the native mixer, so parity is by construction.
- No new architecture or security policy; protected projects keep it inside the sealed project.

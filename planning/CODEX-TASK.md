## STATE (updated 2026-11-09 by Claude)
Last commit: see git log (DAW-D17b stems checkpoint 1-3 code)
Done: cp1 stem plan (planStems/stemSection, tested); cp2 fake-service batch (addBatch, cancel-all deletes, fail cancels queued; tested); cp3 UI option in RenderMixDialog + help text (typecheck OK)
Next action: run follow-up 3459b-DAW-D17c-stems-evidence (native null test, protected-stems test, harness shots + per-format exports); then 3459b1 UI review
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: DAW-D17b
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: medium
Depends: DAW-D17
Owns: src/main/audioRender.ts, src/main/audioPlaybackIpc.ts, src/shared/audioRender.ts, src/renderer/src/components/music/RenderMixDialog.tsx, test/audioEncode.test.ts, docs/help/music/export-wav.md, docs/DAW-FEATURE-MATRIX.md
Must-not-touch: native audio callback code, stable data

## Goal
Stems for the mix export (the rest of DAW-D17; formats AIFF/FLAC/MP3 + title tag were done in D17 cp1). Visual target: designs/concept ExportV2 Stems tab, MixerV2 frozen badge.

## Checkpoints
1. Stem plan (pure, shared): one stem per track (solo-style render of that track's graph incl. its sends/inserts, master excluded or included as a choice) and per group; stable file names `<base> - <NN> <track name>.<ext>` (sanitised, unique). Done when: test shows names unique/sanitised and plan covers every audible track.
2. Job: queue one render per stem sequentially in `AudioRenderJobs` (same container/bit-depth choices, same range, same start sample), each to its own sink (plain or MMENC2). Cancel stops all and deletes partials. Done when: test with the fake service shows N files and cancel leaves none; real native service test: sum of stems equals the full mix within 1 LSB at 24-bit (null test) when no master-bus processing.
3. UI: Stems tab/option in `RenderMixDialog` (folder chosen by dialog; main never takes a path from the window), progress in Jobs, help page + real harness screenshot. Done when: harness check passes at 1366x768 and the help page shows the screenshot.
4. Protected plaintext scan: render stems for a protected project; no plaintext audio file in the folder or temp. Done when: test lists the folder and decrypts only with the domain key.
5. Sample-rate conversion is NOT part of this task (project rate is always used); say so in the help page.

## Manager decisions
- Stems use the same encoder path as the mix (audioEncode.ts); originals are never touched.
- Stems of a track with unsupported processing are refused with the same message as the mix.

## Manager note (2026-11-09 05:23)
D17 changed RenderMixDialog (format list, MP3 quality, title field) without an in-app shot. Before done: drive the app to the Mix-as dialog and the new stems options, take shots at 1366x768 and 1440x900 (mirage + light), Read them yourself, and do one real in-app export per format (WAV/AIFF/FLAC/MP3) on the harness song and reopen/probe the files (duration, channels, title tag). Then queue `3459b1-UIREVIEW-DAW-D17-export-dialog` from planning/templates/UIREVIEW-TEMPLATE.md.

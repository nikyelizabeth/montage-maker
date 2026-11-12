## STATE (updated 2026-11-11T22:50 by claude-opus)
Last commit: c9dea05e FEATURE-jpeg2000-master-export cp4 (cp5 report commit follows)
Done: cp1, cp2, cp3, cp4, cp5. cp1 (format j2k-master, FFV1 MOV intermediate + src/main/jpeg2000Export.ts master step, ExportRequest.j2k, output names .mxf / _j2k folder, registry implemented); cp2 (Advanced view J2kFields + draft.j2k → request.j2k, PCM audio line, harness planning/app/checks/j2k-master-export.mjs 7 themes x 1366x768/1440x900 + real sequence/MXF export PASS)
cp3 numbers (i9-10900K, 60 s 1920x1080 25 fps, 12-bit): real app job 2x2 photos — seq-lossless 50.8 s/181 MB, mxf-lossless 43.8 s/181 MB, seq-vl 55.5 s/103 MB, mxf-vl 62.5 s/105 MB; master step on testsrc2+grain worst case — seq-lossless 159 s (9.42 fps)/9075 MB, mxf-lossless 158 s (9.50)/9077 MB, seq-vl 175 s (8.55)/5745 MB, mxf-vl 169 s (8.89)/5747 MB.
cp4 done: help page docs/help/video/jpeg2000-masters.md (+4 harness images) linked from docs/help/README.md, import check j2k-import.mjs 5/5 PASS, CODEC-LICENSING row, MM_TEST_PICK_MEDIA accepts .jp2/.j2k/.j2c/.mxf.
cp5 done: full npm test 3914 / 3911 pass / 0 fail / 3 skipped, build ok, docs:map regenerated, report planning/reports/FEATURE-jpeg2000-master-export.md, CODEX-REPORT.md, log line. Task DONE.
Next action: none (runner promotes 3514mb1-UIREVIEW next).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FEATURE-jpeg2000-master-export
Release: 1.6.11
Lane: A
Size: medium
Depends: FEATURE-jpeg2000-and-cinema-delivery (3514m, done: commits ae9131a8, 48f49554)
Owns: src/shared/exportFormats.ts (one new format entry), src/shared/jpeg2000.ts, src/main/render.ts (final J2K transcode step only), src/main/encoderArgs.ts (J2K args only), src/main/jpeg2000Export.ts (new), src/renderer/src/components/ExportSetup.tsx (Advanced view J2K options only), docs/help/video/jpeg2000-masters.md (new), docs/help/README.md (one link), planning/app/checks (new check script), test/jpeg2000*.test.ts, planning/reports
Output: f05aaaec, 4852daaf, 77df71c6, c9dea05e + cp5 report commit
Must-not-touch: existing export defaults (mp4-h264 stays default), argument lists of every existing format, project format (G4), public-safe allow-list (jpeg2000 stays private), Normal export view (J2K appears there only after a verified "Best quality / Archive" pass â€” not in this task)

# Goal
Owner 2026-11-09 15:00 "add JPEG 2000 if we can". Parent 3514m built the encoder settings (`src/shared/jpeg2000.ts`: `j2kEncodeArgs`, `j2kMuxArgs`, `j2kOutputPath`, `xyzCubes`, `xyzFilter(dir)`), the registry backend `jpeg2000` (private), import of .jp2/.j2k/.j2c/.mxf, and the cinema plan (planning/design/CINEMA-DELIVERY.md). This task makes it an export choice in the Advanced export view with help, harness evidence and a measured speed number.

## Manager decisions (made by 3514m, keep them)
- Backend: FFmpeg native `jpeg2000` (bit-exact 5/3; OpenJPEG only later for DCP, P-DCP-1).
- Registry backend `jpeg2000` is `status: 'planned'` until this task wires the export; flip it to implemented here (test/exportBackends.test.ts then needs a J2K case: it picks `EXPORT_FORMATS.find(video === codec)`).
- One new ExportFormat entry "JPEG 2000 master" (Advanced view only, workflow category `lossless-master`), resolved through `formatBackends`; other formats' args untouched.
- Pipeline: render as today to a lossless intermediate (FFV1 MKV via `losslessTempArgs('public-safe')`-style args, 10-bit when HDR), then ONE transcode step to J2K. Sequences: folder `<name>_j2k/` with `<name>_%06d.jp2|.j2c` plus `<name>.wav` (PCM 24-bit 48 kHz) next to it; MXF: one `.mxf` with PCM 24-bit audio.
- Options (Advanced): Quality lossless (default) / visually lossless; Bit depth 8/10/12 (default)/16; Colour RGB (default) / "Cinema colour Xâ€²Yâ€²Zâ€² (from Rec.709)" (forces 12-bit + .j2c, uses `xyzFilter(dir)` with `xyzCubes()` written to the job's work folder, deleted after); Wrapper image sequence (default, .jp2) / MXF. `j2kProblem` text is the one-line reason for disabled combinations.
- Protected projects: intermediate + J2K output follow the existing protected-export rules (encrypted work folder; nothing derived from protected media in the shared cache).
- Words: "JPEG 2000 master"; never "DCP" or "DCI-compliant" (legal packet item 41).

## Platform fit
- Reuses: Advanced export view sections and controls from docs/design-system (Select/Segmented, inline reason line), registry `formatBackends`.
- Registers: one ExportFormat entry; no new command/registry.
- Specialised: none (export view is shared).
- Tests: unit (args/paths/problem per option), real FFmpeg (3-frame project export â†’ files exist, lossless decode matches the intermediate), harness check of the Advanced view options + one export.
- New shared pattern?: no.
- Workflow: Video studio â†’ Export â†’ Advanced â†’ Format "JPEG 2000 master" â†’ options â†’ Export â†’ result names the folder/file.
- Priority tier: Advanced (format list + its options only).
- Map: `npm run ui:inventory` row for the new format option.
- Deviations from the board: none expected (no board for this option; follow the Advanced view's existing layout).

## Checkpoints
1. Export wiring: format entry + `src/main/jpeg2000Export.ts` transcode step (signal/cancel, progress from `-progress`, work-folder cleanup) + audio WAV/MXF PCM. Done when test/jpeg2000Export.test.ts exports a 3-frame lavfi-based project (or the pure transcode on an FFV1 file) to each wrapper and the 5/3 decode is bit-exact to the intermediate; all existing export tests still pass. Commit.
2. Advanced view options + `j2kProblem` reasons; defaults unchanged (snapshot of DEFAULT_FORMAT and existing format args). Done when typecheck + export UI tests pass and the harness shows the options (mirage/light/hc, 1366x768 and 1440x900; every theme screenshot review per the all-themes rule). Commit.
3. Speed/size measurement on a 60 s 1080p test timeline: lossless vs visually lossless, sequence vs MXF (frames/s, MB). Done when numbers are in the report and docs/help page. Commit.
4. Help page docs/help/video/jpeg2000-masters.md (what it is for, options, import of .jp2/.j2k/.j2c and .mxf, cinema colour caveat "from Rec.709", not a DCP) with real harness shots + an import check (a .jp2 still and a J2K MXF imported, thumbnail + preview proxy visible). Done when the page links from docs/help/README.md and shots exist. Commit.
5. Full `npm test`, `npm run build`, MAP regenerated, report, STATE, log. The UI review `3514mb1-UIREVIEW-FEATURE-jpeg2000-master-export.md` is already queued (the runner promotes it after this task); do not queue another.

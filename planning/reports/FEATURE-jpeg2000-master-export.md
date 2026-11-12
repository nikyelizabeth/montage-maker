# FEATURE-jpeg2000-master-export (3514mb): "JPEG 2000 master" in the Advanced export view

Agent: claude-opus
Result: done

## Journey status
No journey stage regressed (full suite green, existing export arguments proved unchanged by the encoder golden). New in the Video journey's Export stage (development/private builds): Export video › Advanced › Format "JPEG 2000 master" → options → Export → a `<name>_j2k` folder of `.jp2`/`.j2c` frames (+ `<name>.wav` when there is sound) or one `<name>.mxf`. Import of `.jp2`/`.j2k`/`.j2c` and J2K MXF proven in the app (thumbnail + Preview).

## What and why
Owner 2026-11-09 "add JPEG 2000 if we can"; parent 3514m built the encoder settings. This task wires them into export, exactly along the parent's manager decisions:
- **Format entry** `j2k-master` "JPEG 2000 master" (`src/shared/exportFormats.ts`), video codec `jpeg2000`, workflow category *Lossless master*. To the render pipeline it is a lossless **FFV1 MOV** intermediate (`J2K_INTERMEDIATE_ARGS`, FFV1 level 3, 16 slices, CRC) — MOV because FFV1 can't go in MP4 and the MOV family keeps the frame-exact concat/overlay timing (same reasoning as the public-safe segments). `container`/`ext` describe that intermediate; the output name uses `exportOutputExt` (`.mxf` or `_j2k`).
- **Master step** `src/main/jpeg2000Export.ts` `writeJ2kMaster`: one FFmpeg run from the checked intermediate (Rec.709 limited YUV → chosen RGB depth, or X′Y′Z′ via `xyzFilter` with the LUTs written to `<work>/j2k-lut` and removed), PCM 24-bit 48 kHz sound (WAV next to a sequence, inside the MXF), progress from `-progress`, abort via the job signal, written under `<name>.part.mxf` / `<name>_j2k.part`, frame count checked before naming, `.part` removed on any failure/cancel. Replacing an earlier sequence removes only that export's own files from the folder (user files stay).
- **render.ts** (final step only, plus the minimum the pipeline needs): the intermediate goes to `<work>/j2k-intermediate.mov` (the job's work folder — the restricted/encrypted private folder for protected projects, so nothing protected-derived reaches the shared cache), scene composites use `.mov` for this format, the picture-stream cache is off for it, sound is forced to PCM 24-bit 48 kHz, equal parts / "Also make" versions are refused (`j2kRequestProblem`), and the final rename is replaced by `writeJ2kMaster`.
- **Options** travel with the export request, not the project (`ExportRequest.j2k`, checked by `cleanJ2k` in main `exportRequest()`), so the project format is untouched (G4).
- **Advanced view** (`ExportSetup.tsx` `J2kFields`): Lossless / Visually lossless and Image sequence / MXF (shared `SegmentedControl`), Bit depth, Colour (RGB / "Cinema colour X′Y′Z′ (from Rec.709)"), Picture files (.jp2 / .j2c, sequence only) as `.field` selects; X′Y′Z′ disables depth and file type with `j2kProblem`'s own sentences as the reason line. The Quality list is replaced by these; the Audio section shows the fixed PCM line. The list comes from `advancedExportFormats()`; `offeredExportFormats()` (Normal view, setup wizard, Split tool) never includes it.
- **Build profile**: private only. `advancedExportFormats` hides it in public-safe; a saved `j2k-master` resolves to MP4 H.264 there (`J2K_ENCODE_FALLBACK_NOTICE`); registry backend `jpeg2000` flipped to implemented and still not allowed in public-safe.
- Words: "JPEG 2000 master"; the UI never says DCP; the help page states it is **not** a DCP (task cp4).

## Commits
- f05aaaec cp1 export wiring
- 4852daaf cp2 Advanced view options + harness
- 77df71c6 cp3 speed/size measurement
- c9dea05e cp4 help page + import check + CODEC-LICENSING
- (this commit) cp5 full suite, build, MAP, report, STATE, log

## Tests (real output)
- `test/jpeg2000Export.test.ts` 6/6: format entry/lists/profile/registry, options repair + names + refusals, export draft → request, availability; real FFmpeg: sequence 12-bit 5/3 + WAV decodes **bit-exact** to the intermediate (framemd5), MXF 10-bit 5/3 bit-exact with PCM 24-bit, replace keeps a user file, X′Y′Z′ `.j2c` + visually lossless MXF written, wrong frame count and cancel leave nothing.
- `test/exportBackends.test.ts`: new case "video backend jpeg2000 (jpeg2000 master step) encodes 1 s into MXF and probes as jpeg2000" ✔ (all others unchanged; qsv/amf skipped as before — no working hardware here).
- Updated for the new entry (no assertion weakened): `codecBackends` (J2K pipeline encoder is ffv1; category lossless-master), `export` (format id list), `exportCodecs.hevcEncode` (offered list excludes the advanced-only entry), `jpeg2000` (registry implemented), `encoderGolden` (J2K excluded from the golden capture so the golden file stays byte-identical and keeps proving every existing format's arguments unchanged; J2K args asserted in jpeg2000Export.test.ts).
- Typecheck clean. Full `npm test`: **tests 3914, pass 3911, fail 0, cancelled 0, skipped 3** (91 s). `npm run build` ok. `npm run docs:map` regenerated (1730 files). `npm run ui:inventory`: no missing menu items or shortcuts (format options are not commands; fixture diff was line endings only, not committed).
- Note: the cp1 commit's new test had a `ResolveContext.present` type error (tests ran, typecheck was not re-run after writing it); fixed in cp2.

## In-app checks (built app, isolated data under %TEMP%\mm-h1)
- `planning/app/checks/j2k-master-export.mjs 1366x768 --export` — 14/14 PASS: J2K listed and enabled in Advanced, its options replace Quality, Normal view shows no J2K option, options inside the window and readable in **all 7 themes** (mirage, studio, hardware, light, gray, pink, hc), X′Y′Z′ forces 12-bit + .j2c with the reason line, real export: `Seq master_j2k/` with exactly 50 × 12-bit 1280×720 `.jp2`, `Mxf master.mxf` with 50 × 10-bit J2K frames, no `.part` left.
- `… 1440x900` — 10/10 PASS (UI part).
- `planning/app/checks/j2k-import.mjs` — 5/5 PASS: 12-bit `.jp2` and 10-bit J2K MXF with PCM imported via Media › Import files… (photo 640×480, video 3 s 640×360), both media-list thumbnails decoded (320 px), Preview frame draws both side by side.
- Shots (read): `planning/app/shots/j2k-master-<theme>-1366x768.png`, `…-1440x900.png` (7 themes each), `j2k-master-xyz-1366x768.png`, `j2k-master-xyz-1440x900.png`, `j2k-import-media-1366x768.png`, `j2k-import-preview-1366x768.png`, `j2k-import-preview-frame.png`.

## Speed and size (cp3; also on the help page)
Intel Core i9-10900K (20 threads), 60 s of 1920×1080 at 25 fps (1,500 frames), 12-bit RGB.

| Variant | Real app export job, 2×2 test photos (`j2k-master-export.mjs --measure=…`) | Master step only, testsrc2 + grain worst case (`j2k-measure.mjs 60 …`) |
|---|---|---|
| Lossless, sequence | 50.8 s (29.5 fps overall), 180.6 MB | 159.2 s, 9.42 fps, 9,075 MB (6.05 MB/frame) |
| Lossless, MXF | 43.8 s (34.2 fps), 181.4 MB | 157.9 s, 9.50 fps, 9,077 MB |
| Visually lossless, sequence | 55.5 s (27.0 fps), 103.3 MB | 175.4 s, 8.55 fps, 5,745 MB (3.83 MB/frame) |
| Visually lossless, MXF | 62.5 s (24.0 fps), 104.6 MB | 168.6 s, 8.89 fps, 5,747 MB |

Size follows picture detail (intra-only codec); visually lossless ≈ 57–63% of lossless; MXF and sequence are the same size; the FFmpeg native J2K encoder is the bottleneck on detailed footage (~9.5 fps at 1080p).

## UI self-check (no board for this option; follows the Advanced view's existing layout)
| Element | Expected (Advanced view pattern) | App | Status |
|---|---|---|---|
| Format row | radio row with note, like other formats | same | fixed/ok |
| Options | shared SegmentedControl + `.field` selects | same | ok |
| Field labels | one line | "Bit depth" / "Picture files" wrap at the longest word (shared `.field` grid: `minmax(min-content,1fr)`), as other `.field`s in narrow columns; tried a single row first (worse), now stacked like Quality | left for 3514mb1 UI review |
| Disabled reason | inline one-line reason | `j2kProblem` text under the selects | ok |
| Themes | readable in all 7 | checked by script + shots read (mirage, light, hc, pink) | ok |

## Decisions (Codex decision = safest option)
- HDR + JPEG 2000 refused (`hdrRefusal`: "made from SDR (Rec.709) here"): the X′Y′Z′ chain and the RGB conversion assume Rec.709 SDR, and an untagged PQ/HLG master would be mislabelled. The manager note "10-bit when HDR" is therefore not used; HDR masters need their own task.
- Library destination + image sequence refused at queue time (`addRenderJob`: a folder can't be delivered to the Library); MXF goes like any video.
- Availability: a format-test cache made before this format existed has no row for it; J2K is offered anyway (FFV1 + native J2K are always in the private build), and a failed test row still disables it. `FORMAT_TESTS_VERSION` not bumped (would re-run every format test on every PC).
- Picture-stream cache off for J2K (its intermediate is not a delivered MP4/MOV).

## Deviations (files outside `Owns:`, each the minimum to make the wiring real)
`src/main/jobs.ts` (output names via `exportOutputExt`, pass `j2k` to renderBatch, refusals in `addRenderJob`), `src/main/index.ts` (`cleanJ2k` on the IPC request), `src/shared/codecBackends.ts` (status flip ordered by the manager decision), `src/shared/estimate.ts` + `src/shared/outputLimits.ts` (Record entries for the new codec id), `src/renderer/src/store/exportRequest.ts` (draft → request), `src/shared/testHooks.ts` (test-only Import dialog hook accepts .jp2/.j2k/.j2c/.mxf), `docs/CODEC-LICENSING.md` (rule: codec changes update it), tests listed above. `render.ts` changes beyond the final step: `compositeExt`, `keepsPicture`, `withJ2kSound`, refusal + intermediate path (needed for the pipeline to make an FFV1 MOV).

## Not done / follow-ups (not queued; 3514mb1 UI review is already queued and runs next)
- The export estimate sizes a J2K master with the default options (12-bit lossless); `main/estimate.ts` does not pass `request.j2k` yet, so a visually lossless or 8-bit estimate is high. Small follow-up if the UI review wants it.
- The harness export project has no sound, so WAV/MXF audio from a real app job is proven by unit tests (real FFmpeg) only.
- The format test in `hardware.ts` checks the FFV1 intermediate for `j2k-master`, not the J2K encoder itself (the encoder is part of the private FFmpeg build; the export reports a clear error if it fails).
- Normal view "Best quality / Archive" card stays without J2K (task: only after a verified pass).
- No review agent run: within the existing pipeline (no new process/IPC/crypto); `qa-engineer` is for the end of a stage.

Manager: delete — none.

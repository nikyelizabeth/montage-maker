## STATE (updated 2026-11-16 by claude-opus)
Last commit: cp0+cp1 (design note + senior-engineer consult; master.format / track surroundPan fields + validation)
Done: cp0 (report design note, 4 accepted blockers), cp1 (model fields, test/surroundModel.test.ts 4/4)
Next action: cp2 native SurroundPanner.h + TS fixture table + native test target; cp3/cp4 need files outside Owns -> combined follow-up
Failing: none
Files in progress (uncommitted): none

Status: ready
# Task
Overlap-ok: yes (inherits R12b-surround-pan: 1.6.12 audio/native work)
Model: opus
Agents: claude-opus
Id: R12b-surround-pan-wire
Release: 1.6.12
Lane: A
Size: large
Depends: R12b-surround-pan
Owns: src/shared/music/model.ts (MusicTrack.surroundPan?, MusicSection.master.format? only), src/shared/music/automation.ts (surround lane props only), src/shared/music/surroundPan.ts, native/audio-service/src/SurroundPanner.h, native/audio-service/src/RtEngine.h (master bus width + per-track pan matrix only), native/audio-service/test/surround*, native/audio-service/CMakeLists.txt (one test target), src/main/**/audioEngine* (pan matrix in the engine snapshot only), src/renderer/src/components/music/SurroundPanner.tsx, src/renderer/src/components/music/Inspector* (mount point only), docs/help/music/surround-panner.md, docs/help COVERAGE row, test/**/surround*, planning/app/checks/r12b-surround-pan.mjs, planning/app/shots/r12b-surround-*, planning/reports/R12b-surround-pan-wire.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue*; the stereo pan law and stereo master path (byte-identical output for stereo projects); unrelated modules; Atmos/Dolby or other brand layout names in UI/help
Patent: none known (pairwise amplitude panning; HOA/Ambisonics clear per checklist; no brand layouts)
Tests: npm run typecheck; test/surroundPan.test.ts + new targeted tests; native surround test target; full npm test + npm run build + npm run test:native before the last commit; RT soak when the RT path changes
Feature flag: the whole surround master/panner stays DARK behind MM_SURROUND=1 until cp4 passes.

# Goal
Make the surround panner from R12b-surround-pan (src/shared/music/surroundPan.ts, commit 53acbdcb3) audible and editable: a surround master bus in the engine, the native pan kernel, the project fields, automation lanes, the Inspector panner and its help page. Stereo projects stay byte-identical.

## Checkpoints
0. Design note in the report (master bus width, where the pan matrix is applied, gain smoothing, how a surround master folds to the stereo device via busConversion, snapshot fields). One `senior-engineer` consult on that note (new engine bus = new architecture). Done when the note + accepted findings are in the report.
1. Project fields (additive, optional): `MusicSection.master.format?: BusFormatId` (absent = stereo) and `MusicTrack.surroundPan?: SurroundPan` parsed with `parseSurroundPan`; add `requires-features` only when a non-stereo master is set. Done when model round-trip tests pass and a stereo project saves with no new fields.
2. Native kernel `SurroundPanner.h` (header-only, audio thread: no allocation, no locks; per-block linear gain ramp between matrices) with a native test that matches `surroundPanMatrix` fixtures (generate the fixture table from the TS reference in a TS test, compare in C++ within 1e-6). Done when the native target passes and the TS fixture test passes.
3. Engine: when the master format is surround, each track's post-fader signal goes through its pan matrix into the wide master, then `busConversion(master, device)` to the device channels; otherwise the existing stereo path runs unchanged. Automation lanes `surroundAzimuth|surroundElevation|surroundSpread|surroundWidth|surroundLfe` (0..1 like effect lanes, mapped by `surroundPanFromNorm`). Done when: a stereo-project offline render is bit-identical before/after (test), a 5.1 offline render of a mono click at azimuth 30 has energy on L only, and the RT soak shows no new xruns.
4. UI + help: `SurroundPanner.tsx` (circular pad with speaker dots from `surroundPannerLayout`, draggable source, Elevation/Spread/Width/LFE controls from the shared ui library, keyboard nudges, every theme, 100-200 % scale) mounted in the track Inspector only when the master is surround; help page docs/help/music/surround-panner.md + COVERAGE; harness check + shots (Mirage, Light, High contrast at 1366x768 and 1440x900); UI self-review table in the report (brand-new control -> queue one UIREVIEW task). Done when shots are read and the help page is generated into offline help.

## Manager decisions
- Generic layout names only (LCR, 5.1, 7.1, 7.1.4). No object-audio authoring; no binaural renderer in this task.
- Speaker angles are nominal (L/R Â±30, C 0, Ls/Rs Â±110, Lss/Rss Â±90, Lrs/Rrs Â±150, heights Â±45/Â±135 at 45Â°); no per-room speaker calibration yet.
- Azimuth automation interpolates linearly in degrees (documented in surroundPan.ts); a shortest-arc option is polish for queue-hold.
- If the engine change cannot keep stereo output bit-identical, stop at cp2 and report partial (never change the stereo path to make surround fit).

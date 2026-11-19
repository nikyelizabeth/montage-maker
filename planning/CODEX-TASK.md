## STATE (updated 2026-11-19T15:00 by claude-opus)
Last commit: (this commit) FIX-REVIEW-1.6.16-ml: lint:boundaries fix (watermark picker via store/exportRequest) + help wording
Done: cp1 (H1), M6, L9, L10 (4df411ff7); cp2 M1 + cp3 M2/M3/L6/L14 (ff456ec78); cp4 M4, M5, M7, M8 (e65db1f58); cp5a L1-L5 (7355c36fa); cp5b L7, L8, L11, L12, L13, L15, L16 (3c89050a4); runner autocheck fix (ExportSetup IPC moved to pickWatermarkImage); help pages (burn-in watermark/range/order/length, analysis tempo/upgrade)
Next action: harness check for watermark in preview (write planning/app/checks/fix1616-watermark-preview.mjs, npm run build, hw.ps1 check), docs:map, full npm test + build, report, UIREVIEW queue file, Status done
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: FIX-REVIEW-1.6.16-ml
Release: 1.6.16
Lane: A
Size: large
Depends: REVIEW-1.6.16
Overlap-ok: yes (manager 14:23: release fix)
Owns: src/main/render.ts (burn-in plan + watermark only), src/shared/montage/burnIn.ts, src/renderer/src/components/ExportSetup.tsx (burn-in section only), src/main/index.ts (exportRequest burnIn path check only), src/renderer/src/preview/engine.ts (drawBurnIn order, reframe aspect source), src/shared/music/visualModTrack.ts, src/main/visualModExport.ts, src/shared/music/fitToLength.ts, src/shared/music/fitToLengthApply.ts, src/renderer/src/store/fitToLength.ts, src/shared/music/musicDetect.ts (analyser version only), src/shared/music/musicAnalysisStore.ts, src/shared/music/beatEdits.ts, src/main/library/musicAnalysis.ts, src/renderer/src/components/music/MusicAnalysisPanel.tsx, src/renderer/src/components/music/BeatOverlay.tsx, src/main/exchange.ts, src/main/exchangeIpc.ts, src/main/exchangeService.ts, src/main/audioPlaybackIpc.ts (planExchangeStems only), src/main/audioRender.ts (non-retryable/no-output job flag only), src/shared/montage/lyrics.ts, src/shared/oplayer/defs.ts (lyric.splitWords/setWords, trim.cutToBeat beats cap), src/shared/montage/migrate.ts (requires stamps only), src/renderer/src/store/musicVideo/cutToBeatRun.ts, test/ (matching test files; new small tests), docs/help (burn-in, fit-to-length, beats, exchange pages if wording changes), planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; native/; keyring/vault/crypto (chunked.ts unchanged); project format beyond the requires stamps of L11; planning/queue*
Tests: typecheck; the test files covering each change (burnIn, render burn-in, visualModTrack/modulationVideo, fitToLength*, musicAnalysis*, beatEdits, exchange*, lyrics, oplayer); real-FFmpeg test for H1; full npm test + build once before the last commit
Patent: none (fixes; assists stay user-initiated, no auto-apply added)

# Goal
Fix the findings of planning/reports/REVIEW-1.6.16.md. Read its Findings section first: it has the file:line evidence and the failure examples. **H1 is HIGH: R-1.6.16 must not publish with burn-in visible until H1 is fixed.** If H1 cannot be fixed in this task, hide the Burn-in section behind a flag (off) for 1.6.16 instead.

## Checkpoints
1. **H1: burn-in aligned on ranged and part exports.**
   - Fix: shift the burn image-sequence input by `f0` frames (e.g. `setpts=PTS+f0/FRAME_RATE/TB` in the plan graph), or lay the burn overlay after the cut.
   - Check that equal-parts exports use the same path.
   - Done when a real-FFmpeg test exports a range with `cut.f0 > 0`, reads the first output frame and shows the label of timeline frame `f0` (not `2Â·f0`, and no frozen last label). The full-length burn-in test stays green.
2. **M1: Fit to length cost bound.**
   - Cap the phrase boundaries or the candidates (e.g. â‰¤200 boundaries, best-k `j` per `i`), and skip the `loopsÂ²` pass above a limit.
   - Bound the correction's beat count by the audio length.
   - Done when a test with a one-chord, equal-level 10-minute input and 400 bpm (or 100k-beat) beats returns in < 1 s with â‰¤ N candidates, and the fitToLength tests stay green.
3. **M2 + M3: analysis upgrade and tempo after beat edits.**
   - Bump `MUSIC_ANALYSER.version`, or enable Analyse when the stored analysis has no onsets/downbeats.
   - Make `setBpm` drop `beats`/`downbeatSample` (after a confirm), or disable the tempo controls while beats are hand-edited, with a reason tooltip.
   - Done when: a store test shows a v1 entry without downbeats is re-detected or Analyse is enabled; a test shows Halve after a beat move changes the beat grid or is refused with the reason.
4. **M4â€“M8: preview/export parity and burn-in cost.**
   - M4: in preview, draw the burn-in after `pictureMod.apply`.
   - M5: cap picture-modulation keys per property (â‰¤2000, widening the tolerance) with a notice, and cap the blur `sendcmd` list.
   - M6: one looped image when the labels are static; otherwise render only at label changes, or set a frame/disk limit with a clear message.
   - M7: the watermark image honours `position` and shows in preview; the path comes from the shared file picker (main dialog, image extensions only); `exportRequest()` refuses `isProtectedPath` / non-image paths.
   - M8: the preview reframe comes from the explicit preview aspect chip, not from the resolution shape.
   - Done when each item has a test, plus one harness check for the watermark in preview (one shot, Mirage).
5. **Lows L1â€“L16** (each with a small test or a grep where it is UI text):
   - **Exchange:**
     - L1: abort the save on lock, and check `areaKey` before each entry.
     - L2: ExchangeError with the unlock text when a lock happens mid-open.
     - L3: exchange stem jobs are non-retryable and show no outputs.
     - L4: `realpath` check on package entries.
     - L5: cancel is flag-gated.
   - **Music analysis and beats:**
     - L6: import-time memory-only marking only for jobs it started.
     - L14: re-anchor the bar start to the next beat.
     - L15: window/cap the onsets in the overlay.
   - **Lyrics:**
     - L7: clear words only when the text really differs; `setWords` fails when nothing survives.
     - L8: `lyric.splitWords` / `lyric.setWords` refuse when words exist unless `replace` is set.
   - **Burn-in:**
     - L9: strip XML control chars in `svgEscape`.
     - L10: rational `-framerate`.
   - **Project format:** L11: requires stamps for `visualModulation` / `crossfadeShape`, added to `KNOWN_FEATURES`.
   - **Fit to length:**
     - L12: no session autosave while a Fit preview runs.
     - L13: Fit Apply keeps unknown clip keys and `game`.
   - **Cut to beat:** L16: thin the beat list before `trim.cutToBeat`, or check its length with a clear message.
6. Report planning/reports/FIX-REVIEW-1.6.16-ml.md, CODEX-LOG line, Status done. If visible UI changed (M7 picker, M3 tooltip), queue `0200z1m1-UIREVIEW-FIX-REVIEW-1.6.16-ml.md` (one review round cap).

## Manager decisions (already made by REVIEW-1.6.16)
- H1 is the only high finding. Everything fits the existing architecture, so no owner approval is needed.
- H1: prefer the `setpts` shift on the burn input (smallest change, keeps the overlay before the cut) over moving the overlay after the cut.
- If H1 slips, hide burn-in for 1.6.16 (safest option: hide the unfinished feature rather than expose it). Do not ship it visible.
- M2: prefer bumping the analyser version (simplest, cache-key based). Old entries are re-detected on demand; nothing is deleted.
- M7: the watermark path is chosen by a main-process dialog. The window never types a path.
- M5/M6: caps come with a visible notice; never silently drop modulation or labels.
- Nothing is exposed to automation; assists stay user-initiated.


## Runner automatic check FAILED (2026-11-19T14:43:37) — FIXED 2026-11-19T15:00
After commit(s) 0056b26..3c89050: typecheck exit 0, lint:boundaries exit 1 (ExportSetup.tsx window.api 3 -> 4). Fixed: watermark picker moved to store/exportRequest.ts pickWatermarkImage(); lint:boundaries "ratchet ok", typecheck exit 0.


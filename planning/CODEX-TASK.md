## STATE (updated 2026-11-20 by claude-opus)
Last commit: (cp8 commit) M5-M7 (cp1 = 6d67094e2, cp2-3 = 423becfa1, cp4 = 4478e839e, cp5/6/9 = b224abae6, cp7 = a2f4dfd19)
Done: cp0, cp1 (H1 + L1), cp2 (H2), cp3 (H3), cp4 unit part (M1; harness check planning/app/checks/fix-1617-m1-ctrlk-generators.mjs to run after npm run build), cp5 (M2 gradientT + grad2 key), cp6 (M3 nullItemGraph), cp9 (M8 src/main/generatorFrames.ts dispose), cp7 (M4 previewGatePlan node-graph gate + help), cp8 (M5 crawl travel 2W + no padX, M6 scene roll shifts right panel offsets + locks, M7 countdownBeepsInWindow; L5 fit last frame)
Next action: cp10 lows (L4), full npm test + build, harness Ctrl K check + reshoot ce-clip-normalize (Hold slider gone) in Mirage/Light/HC, report.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-REVIEW-1.6.17-ml
Release: 1.6.17
Lane: A
Size: medium
Depends: REVIEW-1.6.17; lane B commit 146321efc (CE generators/credits/clip-normalize) integrated on develop
Overlap-ok: yes
Owns: src/shared/montage/clipLoudness.ts, src/shared/montage/generators.ts, src/shared/montage/credits.ts, src/shared/montage/cutToBeat.ts, src/shared/montage/audio.ts, src/shared/oplayer/defs.ts, src/renderer/src/store/generators.ts, src/renderer/src/store/menuItems.ts, src/renderer/src/preview/audio.ts, src/renderer/src/components/MediaLibrary.tsx, src/renderer/src/components/mediaLibraryToolbar.tsx, src/main/render.ts, src/main/segmentGraph.ts, test/*, docs/help/*, planning/reports/FIX-REVIEW-1.6.17-ml.md
Must-not-touch: stable checkout/data, runner files, native/, encryption/keyring code
Tests: npm run typecheck; test/clipLoudness*.test.ts, test/generators*.test.ts, test/credits*.test.ts, test/cutToBeat*.test.ts (+ new real-FFmpeg gate test); full npm test + npm run build before the last commit
Common: COMMON.md

## Goal
Fix the HIGH and MEDIUM findings of planning/reports/REVIEW-1.6.17.md (read its Findings section first) before QA-1.6.17.

## Checkpoints
0. Confirm `src/shared/montage/generators.ts` and `clipLoudness.ts` exist on develop (lane B 146321efc integrated). Done when they exist; otherwise stop with `Result: waiting` naming the integration.
1. H1 gate: `ffmpegGateFilter` emits only options FFmpeg 9.0.2 `agate` has (no `hold`; see artifacts/ffmpeg/src/ffmpeg-9.0.2/libavfilter/af_agate.c). Hide `holdMs` in UI/ops or emulate it truthfully. Done when a real-FFmpeg test mixes a gated clip without error.
2. H2 credits ops: credits edits with 50+ rows succeed (structured param or a cap matching `cleanCredits`). Done when a test applies a 50-row spec through the op and reads it back.
3. H3 credits cache key: `generatorKeyPart` hashes the cleaned spec. Done when a test shows two specs differing only in one row's text give different segment keys.
4. M1 commands: `media.insert*` generator ids in `APP_COMMAND_IDS`; Ctrl K and the Media menu run them. Done when the command reachability test covers them (and a harness Ctrl K check passes).
5. M2 gradient: centred geq expression; done when a test samples lavfi output (or the expression) at 0/90/180/270Â° and matches the preview gradient's ends.
6. M3 HDR: generator branch uses the same HDR graph as the black filler. Done when a planScene/encode-args test with HDR settings shows `graphicsToOutput` on a generator segment.
7. M4 preview gate: a real gate (envelope â†’ gain) or the preview shows the gate as export-only. Done when the preview no longer uses a compressor for the gate and help says what you hear.
8. M5â€“M7 (reviewer findings, verify first): crawl geometry + canvas padX, cut-to-beat scene roll (shift right-scene clips, respect locks), countdown beep timing. Done when each has a test or is recorded as not reproducible with the reason.
9. M8 generator frames: written under the render work dir and removed after the segment encode. Done when a test shows no `gen-seq-*` / `gen-bars-*` left in the cache dir after a render.
10. Lows L1, L4, L5 where cheap; rest listed in the report. Report, STATE, Status done, CODEX-LOG line.

## Manager decisions (already made by REVIEW-1.6.17)
- If H1â€“H3 cannot all be fixed in time for 1.6.17: hide the gate controls and the Credits generator for 1.6.17 (safest), never publish them broken.
- No UI redesign here; M1 is wiring only. A UIREVIEW is not needed unless a screen changes visibly (gate export-only label: one shot in Mirage/Light/HC).


## Runner 2026-11-19T23:59:50: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


## Manager 2026-11-20 01:17
Deps MET: lane-b 77d093f9d2 (generators, clipLoudness, credits, slowmo, etc.) merged into develop at 01:04 (validated, green). Do not report waiting; fix H1-H3 + mediums now.

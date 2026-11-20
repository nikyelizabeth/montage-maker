# FIX-REVIEW-1.6.17-ml
Agent: claude-opus
Result: done (code checkpoints 0–10 done and tested; the two in-app checks could not run here — they are in follow-up queue/0400z1mb-FIX-REVIEW-1.6.17-ml-b.md)

## Journey status (session 6, 2026-11-20)
Edit → export journey with the 1.6.17 CE features: a clip with a noise gate now exports (it failed every export before: H1). Credits lists of any length (up to 500 rows) can be edited, and re-exports show the edited text (H2, H3). Gradients, generator HDR exports, crawls, countdown beeps and cut-to-beat scene rolls now match between preview and export. No passing journey stage regressed (full `npm test` green).

## Session 6 (2026-11-20, claude-opus): fixes
Deps were met (lane-b 77d093f9d2 merged; generators.ts, clipLoudness.ts, credits.ts present). All HIGH and MEDIUM findings fixed.

| Id | Fix | Commit | Test |
|---|---|---|---|
| H1 | `ffmpegGateFilter` emits only agate 9.0.2 options (checked `af_agate.c`): threshold, ratio=20, range=−24 dB, attack, release, detection, link. No `hold`. `holdMs` reserved/dark: optional, preserved when stored, ignored by `clip.setGate`, Hold slider removed from the clip inspector | 6d67094e2 | new `test/clipGateFfmpeg.test.ts`: real vendor FFmpeg mixes a gated clip with another (eventChain shape → amix), a −60 dBFS sine is pulled down, a −6 dBFS sine passes |
| L1 | `requires: core-edit-clip-loudness` only for a gate (loudness metadata alone is harmless to older builds) | 6d67094e2 | clipLoudness 8/8 |
| H2 | `GENERATOR_JSON_MAX` (fits 500 rows of 2×200 chars, escaped ×2) for both generator ops; a single-generator-op batch may be 2×that + 64 KB in `parseBatch` (same pattern as notes); control chars dropped from credits text | 423becfa1 | new `test/creditsOps.test.ts`: 50-row spec inserted + edited through `planBatch` + apply and read back; the largest spec cleanCredits keeps (500 rows of max-length `"\` text) passes |
| H3 | credits key = `credits2:<CREDITS_RENDER_VERSION>:<two cyrb53 hashes of the cleaned spec JSON>` | 423becfa1 | one-row text, speed, columns and fades each change the key; same spec → same key |
| M1 | the five `media.insert*` generator ids added to `APP_COMMAND_IDS` | 4478e839e | `test/menuItems.test.ts`: all five are App-bound, enabled and run from Media › Generators. Harness Ctrl K check written (`planning/app/checks/fix-1617-m1-ctrlk-generators.mjs`), not run (see below) |
| M2 | gradient geq centred like the preview canvas (`gradientT`, pixel centres); key `grad2:` so old flat segments are not reused | b224abae6 | new `test/generatorGradient.test.ts`: real FFmpeg frame at 0/45/90/180/270°, four corners + centre within 2/255 of the preview formula; not flat |
| M3 | `nullItemGraph(kind, hdr)` in segmentGraph.ts: black filler and every generator graph end `format=yuv420p,graphicsToOutput(hdr)` in an HDR export | b224abae6 | new `test/generatorFrames.test.ts`: all six generator kinds carry `graphicsToOutput` with HDR, no zscale in SDR |
| M8 | generator frames moved to `src/main/generatorFrames.ts`: fresh `gen-*` mkdtemp next to the segment (cache, or the private dir for private projects), `dispose()` in encodeSegment's `finally` (also on failure/cancel) | b224abae6 | real FFmpeg encode of credits/countdown/labelled bars: no `gen-*` left; cancelled render leaves nothing |
| M4 | preview gate = envelope → gain node graph (square → 1-pole envelope τ=release → step at threshold → 1-pole smoother τ=attack → VCA), no compressor; `previewGatePlan` + reference `simulatePreviewGate`; help page says what you hear | a2f4dfd19 | `clipGateFfmpeg.test.ts`: preview reference vs real FFmpeg — quiet attenuation within 6 dB, loud within 1 dB |
| M5 | verified: crawl travel used the stacked height and the SVG had a `translate(padX)` the canvas lacked. Crawl travel = 2 × width, padX removed (one geometry) | 92ed972b9 | `credits.test.ts` M5+L5: first frame at x=W, last at x=−W, no extra group |
| L5 (part) | fit timing reaches the full travel on the last frame (k/(n−1)) | 92ed972b9 | same test (roll) |
| M6 | verified: the scene roll moved every cut inside the right scene. Now the right scene's lane offsets move with the boundary (cuts stay in program time), refused for locked lanes / edit-locked app scenes, earlier moves capped by lane offset headroom | 92ed972b9 + f05971fde | `cutToBeat.test.ts` M6: inner cut stays on its beat (old code: drifts to 3.7 s), locked lane not rolled, offset never < 0 |
| M7 | verified: beeps used window-relative time. `countdownBeepsInWindow` keeps clip-local times (like the digits) and cuts to the window | 92ed972b9 | `generators.test.ts` M7: window from 1.5 s, each beep sits on its digit in the SVG; cut beep shortened |
| L4 (part) | subclip menu row recognised by identity (WeakSet), not the label | 1937cab69 | typecheck; full npm test |

### Codex decisions (safest option, recorded)
- Hold: emulating it truthfully is not possible with agate; kept the field dark rather than deleting stored values (keep data over delete).
- Cut-to-beat earlier move with no lane headroom: refused (counted in `refused`) instead of drifting cuts. Rolling the first clip's head instead is deferred (follow-up file).
- Generator frames for private projects stay in the private dir (as before), now deleted after each segment.

### Deviations (outside Owns, needed by the checkpoints)
- `src/renderer/src/components/ClipInspector.tsx` (H1: remove the Hold slider), `src/shared/oplayer/plan.ts` (H2 batch cap), `src/main/generatorFrames.ts` new + `docs/MAP.md` regenerated (M3/M8 testable module), `src/renderer/src/components/mediaLibraryMenu.ts` (L4).
- Commit 92ed972b9 went in with a typecheck error (`Scene.owner` → the lock is on `scene.card.owner`) because typecheck and commit ran in parallel; fixed in f05971fde right after (typecheck clean, cutToBeat 10/10).

### Tests (verbatim counts)
- Targeted: clipGateFfmpeg 1/1, clipLoudness 8/8, credits + creditsOps 12/12, generators 10/10, generatorGradient 2/2, generatorFrames 3/3, cutToBeat 10/10, menuItems 4/4, oplayer + opsApproval 19/19.
- `npm run typecheck`: clean (after f05971fde and after 1937cab69).
- Full `npm test` (before 1937cab69, after all code except the L4 two-file change, which typechecks): `ℹ tests 6226`, `ℹ pass 6216`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 10`.
- `npm run build`: built (main 4.27 s, preload 593 ms, renderer 11.03 s).

### In-app checks: blocked here
`hw.ps1 check planning/app/checks/fix-1617-m1-ctrlk-generators.mjs` failed to start the app: `spawn C:\Users\nickh\Projects\montage-maker\node_modules\electron\dist\electron.exe ENOENT`. This worktree has `node_modules/electron/package.json` but no `dist/electron.exe`; fresh.mjs then falls back to the main checkout path, which does not exist either (nothing was read or written there). `npm rebuild electron` was refused in this session. So: no Ctrl K harness run and no re-shoot of the inspector without the Hold slider. Both are checkpoints 1–2 of the follow-up. Manager: restore the Electron binary in montage-maker-dev.

### Not done (in the follow-up 0400z1mb unless noted)
- Harness Ctrl K check; re-shoot `docs/help/video/images/ce-clip-normalize-*` (they still show the Hold slider).
- L5 rest: stale generator title after edit; normalize overwrites a manual gain; speed change does not clear `loudness`; `normalizeSelectedLoudness` after an await.
- L4 rest: Generators toolbar raw `<button>` → shared Button/InfoTip.
- L2, L3, L6: recorded only (not cheap / reviewer-uncertain).

## Session 1–5 (waiting on lane B integration)

## What happened
Checkpoint 0 checks that lane B's commit 146321efc is integrated on develop. It is not:
- `Glob src/shared/montage/{generators,clipLoudness,credits}.ts` found no files on develop at caf1f276b.
- `git log -1 146321efc` shows the commit exists as a lane-b runner commit, but its files are not in the develop tree.

The task says to stop with `Result: waiting` in this case. All the code it fixes (agate gate, generators, credits, cut-to-beat roll) lives only in that unintegrated lane B change, so none of checkpoints 1–10 can start yet.

## Waiting on
The lane B integration of 146321efc (CE generators, credits and clip normalize) onto develop.

## Dirty tree on entry (not committed by this task)
There are many runner/manager planning changes: queue/ and queue-b/ deletions, planning/app/shots/*, planning/reports/*, RELEASE-MAP, DEFERRED-FEATURES and others. I left them as they were.

## Tests
None run, because no code changed.

## Follow-ups
None. When the integration lands, this task continues from checkpoint 1.

## Session 2 (2026-11-19, claude-opus)
Re-checked checkpoint 0 at 8c0068bba: `Glob src/shared/montage/{generators,clipLoudness,credits}.ts` still finds no files on develop. Result is still `waiting` on the lane B integration of 146321efc. This is the second waiting result, so under the 2026-11-10 12:18 rule the runner moves the task to queue-hold until the integration lands. No code touched, no tests run.

## Session 3 (2026-11-19, claude-opus)
Re-checked at 059e5e492. Glob still finds none of the three files on develop. `git cat-file -t lane-b:src/shared/montage/generators.ts` prints `blob`, so the code is on lane-b (tip 70891a53f) but has not been integrated. Lane A never merges lane-b, so the result is still `waiting`. Manager: please hold this task until the runner integrates lane B's generators/clipLoudness/credits change, then re-queue it at checkpoint 1. No code touched, no tests run.

## Session 4 (2026-11-19, claude-opus)
Re-checked at 24b5f307c. `Glob src/shared/montage/{generators,clipLoudness,credits}.ts` returns "No files found". This is the fourth `waiting` result in a row, and the automatic queue-hold (rule 2026-11-10 12:18) has not happened. Manager: please move this task to queue-hold, or integrate lane B's generators/clipLoudness/credits change first. Re-promoting it before then uses up a session for nothing. No code touched, no tests run.

## Session 5 (2026-11-19, claude-opus)
Re-checked at 758413b71. `Glob src/shared/montage/{generators,clipLoudness,credits}.ts` returns "No files found" on develop. `git log lane-b -- src/shared/montage/generators.ts` shows it only on lane-b (70891a53f). Lane A must not cherry-pick or merge lane-b (CURRENT-RULES section 9), so there is no safe in-scope step. Fifth `waiting` result. Manager: move this task to queue-hold until the lane B integration lands. No code touched, no tests run.
Agent: claude-opus

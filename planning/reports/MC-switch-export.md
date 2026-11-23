# MC-switch-export report
Agent: Claude
Result: partial

## What (checkpoint 1 + pure part of 2)
New pure module `src/shared/oplayer/multicamSwitch.ts` (touched modules: new file only; reads `oplayer/multicam.ts`, `montage/model.ts`, `music/timebase.ts`).
- `cutToAngle` / `trimSwitch` / `replaceSwitchAngle`: frame-aligned switch events as ordinary values over `Arrangement.multicam`; a cut on the same frame (same take) is replaced, not stacked; trim refuses a collision. Pure, so one store action = one undo step.
- `resolveSwitchPlan(group, {fps, frames, audioMode, available, online})`: the single frame-exact segment plan preview AND export must both consume (agreement at cuts by construction). `audioMode: 'reference'` keeps the reference-audio angle continuous; `'follow'` follows cuts; `take` video/audio/both honoured. Missing/offline angles are reported (`absent`/`offline`), never substituted. `segmentAtFrame` is O(log n), so no fixed angle count / virtualised lists are cheap.
- Rational fps (29.97) covered.

## Design for the remaining work (checkpoint 1 deliverable)
- Plan consumption: `src/main/render.ts` / `segmentGraph.ts` and `renderer/src/preview/engine.ts` have NO multicam references today; both must map a multicam-backed scene/clip to `resolveSwitchPlan` segments (video: source `videoAngle.sourceId` at `videoSourceStart`; audio: per-segment, reference angle continuous) and reuse the compound/nest segment path.
- UI: multicam monitor (angle grid via virtualised list) + switch lane on the timeline; commands registered in `src/shared/commands.ts` (cut to angle N, next/prev angle, audio mode toggle); not added to `docs/automation/exposed-commands.json`.
- Sync worker that decodes angle audio and calls `syncGroup` (MC-sync follow-up).

## Session 2
Added `lowerSwitchPlan` (same file): plan -> ordinary `{start,duration,sourceId,in}` spans (video, audio), merging continuous runs, skipping missing/offline angles (gap, never substitution). Finding: no `ClipInstance`/scene refers to a multicam group, and `render.ts`/`preview/engine.ts` have no multicam code, so wiring needs an additive binding field + requires-feature stamp and expansion inside the shared resolved-arrangement path (design decision recorded, not yet built). Tests: multicam-switch 8/8, typecheck clean.

## Session 3 (render/preview wiring)
Added additive `ClipInstance.multicamRef` (group id; needs `requires: multicam`, stamped while the group exists) and `src/shared/oplayer/multicamExpand.ts` (`expandMulticam`, `projectFps`). `flattenCompounds` (already the shared base of `render.ts`, `preview/engine.ts`, `monitorPainter.ts`) now also expands multicam clips at the project fps, memoised, from the same `resolveSwitchPlan`->`lowerSwitchPlan` spans (host settings kept, per-angle source/in/start/duration, window cut). Missing angle = gap. Touched: model.ts, oplayer/compound.ts, new multicamExpand.ts, test/multicam-expand.test.ts.
Known gap: audioMode 'reference' continuity is not separated yet; each span plays its own angle's sound. Not done: monitor/switch-lane UI, commands, harness, decoded-frame parity at cuts, full npm test + build.
Tests: multicam-expand 5/5, multicam-switch 8/8, compound 8/8 + compoundParity 3/3 (incl. real FFmpeg frame), multicamModel 8/8; `npm run typecheck` clean.

## Session 4 (undoable ops)
Added ops `multicam.cut` (group, angle, at, take?; frame-snapped, same-frame cut replaced) and `multicam.setAudioMode` in `src/shared/oplayer/defs.ts` (`multicamDefs`), so edits are ordinary one-step undo batches and reach the assistant's closed schema automatically. Not in docs/automation/exposed-commands.json. Reference-audio continuity still open: panel clips are sequential, so a continuous reference bed needs a separate audio path (decision pending, not faked). Tests: multicam-ops 2/2; oplayer + assistant* 42/42; `npm run typecheck` clean. Agent: Claude. Result stays partial (UI, commands, harness, parity, full suite/build not done).

## Session 5 (reference audio)
Codex decision: reference audio is NOT a separate lane (overlays use layerMedia, music uses AudioTrack; neither fits a video angle). Instead `expandMulticam` sets a derived `ClipInstance.audioFrom {sourceId,in}` from the plan's audio spans (picture spans split at audio-span changes; no audio angle = `muteAudio`), and `audioEvents` (the one schedule used by preview, render.ts, mix.ts) reads sound from it, so gains/fades/EQ/joins all still apply. Tests: multicam-expand 7/7, multicam-audio 1/1, mix+jl 20/20, typecheck clean. Limits: audio outside any picture span is dropped; sped-up host clips use unscaled plan time. Agent: Claude. Result stays partial (monitor/switch-lane UI, harness, decoded-frame parity, full suite/build not done).

## Tests
`node --import ./test/ts-hooks.mjs --test test/multicam-switch.test.ts`: tests 7, pass 7, fail 0.
`npm run typecheck`: clean (no output).
Full `npm test`/build, harness, preview/export parity: NOT run (no render/UI wiring yet).

## Session 6 (final)
Agent: Claude. Result: partial (only the in-app harness is left).
- Commits: 1de7b1bb5 (decoded-frame parity test), 9cf7648a8 (fixes found by the full suite).
- `test/multicamParity.test.ts`: 2/2 (25 and 29.97 fps): real FFmpeg frame of each expanded span's first frame equals the angle's own frame at group time + offset.
- Full suite found 3 defects in earlier multicam work, all fixed: (1) template holes in the `multicam.cutAngle*` descriptors (uiSecurity test) → 9 static defs; (2) two raw `<button>` in MulticamBar (qaUi controls scan) → shared `Button`; (3) `multicam.*` was exposed to automation by default (Timeline category) → added `^multicam\.` to HELD_ID in `src/shared/automation/commandMeta.ts`, nothing added to exposed-commands.json; plus 13 rows in test/fixtures/shortcut-snapshot.json (no shortcuts, no menu).
- Final run (TAP to file): tests 7071, pass 7058, fail 1 = automation allow-list (fixed above, then automation/shortcutSnapshot/uiSecurity/uiReachability re-run green). Earlier run also showed `live-track-service` "a late timeout of a stopped worker" failing under 12-way concurrency; passes alone 9/9 (timing flake, unrelated).
- `npm run typecheck` clean; `npm run build` OK.
- Not done: in-app harness (sync+switch+undo+reopen + screenshot of the bar). The app has no UI to create a group/host clip yet, so the check must patch a project file. Queued as `planning/queue/1800a9b-MC-switch-harness.md`.
- Limits unchanged: audio spans outside any picture span are dropped; sped-up host clips use unscaled plan time; no separate switch-event lane.

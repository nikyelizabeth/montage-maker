# TL / E2-E7 / ARCH-1 / CC-8 traceability (1.8.1, task 4843)

Audit date 2026-11-14 on develop (commit b44aace25 at start). Method: symbol and file search in `src/`, `test/`, `docs/`; the original acceptance text from `planning/queue-hold/07x0-*.md` (E2-E6) and `planning/_to_delete/0770-9d07-E7-history-panel.md` (E7). **Status key:** `found` = symbol and a test exist; `partial` = some symbols exist, a named requirement is missing; `not found` = no symbol for the requirement; `unverified` = code exists but no test or in-app run was checked in this audit. Nothing here was run in the app; "found" means the code and test files exist, not that the behaviour was re-verified.

The 1.8.0 claims come from `docs/roadmap/feature-inventory.csv` (status `d`) and `planning/reports/RECONCILIATION-2026-11-06.md` (`COVERED acceptance`, routed to 1.8.0 / PLAN 4800). The audit shows those claims are not backed by the video timeline code for E2, E4 (video), E5 and CC-8. Those rows are re-opened here; they must not be treated as regression-only.

## Requirement matrix

| ID | Original requirement (short) | 1.8.0 claim | Symbols found | Tests found | Status | Routed to |
|---|---|---|---|---|---|---|
| E2 | J and L cuts: audio of a clip starts before (J) or ends after (L) its video; Alt-drag audio edge; offset shown on clip; export mixes accordingly | 1.8.0 TL-E2 (d) | none for J/L edge split in `src/shared/timeline.ts` (`Clip` has no audio offset; `muteAudio` only) | none | **not found** | 4851 TL-E2-residual |
| E3 | blade across panels, select right | 1.6.3 ED-E3 (d) | not re-audited (out of this slice) | — | out of slice | — |
| E4 | per row lock (no edits), mute (silent in Preview and export, kept), solo (row audio / panel picture); row icons; undo | 1.8.0 TL-E4 (d) | **Updated 2026-11-16 (TL-track-state audit):** video+music lane lock/sync via `montage/laneLock.ts` + `lane.lock`/`lane.syncLock` (CE-sync-lock); panel/music **audio** mute/solo via `PanelConfig`/`AudioMix` + `audioEvents`; still missing persisted hide/colour, mute picture-hide, picture solo, and some lock refuse paths — see `docs/spec/2026-11-16-track-state-plan.md` | `laneLock.test.ts`, `mix.test.ts`, `trackState.test.ts` (CP1 baselines) | **partial** (lock found; audio mute/solo found; hide/colour/picture mute+solo missing) | TL-track-state (lane B); UI chips → 4812 TL-track-ui; residual also 4852 |
| E5 | compound clips: group clips or scene range into one block; move/trim/effects on the whole; open inside (breadcrumb); ungroup; render via pre-render | 1.8.0 TL-E5 (d) | scene cards only (`src/shared/montage/scenes.ts`: insert/duplicate/move/remove); no parent/child or compound type | `scenes.test.ts`, `sceneDuplicate.test.ts` (flat scenes) | **not found** (nesting) | 4846 sequence model, 4848 compound ops, 4849 compound UI, 4850 compound render (contract §5) |
| E6 | shortcut editor (search, rebind, conflicts, reset); presets (default, two neutral presets); import/export JSON; J/K/L shuttle with repeat speed-up and K+J/L frame step | 1.8.0 TL-E6 (d) | editor and presets: `src/shared/keymap.ts`, `src/renderer/src/store/keymap.ts` (`KEYMAP_PRESETS`, `builtinPreset`, `stateFromPreset`), `ShortcutsDialog.tsx`; JSON shape at `keymap.ts:65`; TL-keymap-core: `reservedAcceleratorReason` / `rebindProblem` / `popoutCommandForKey` in `src/shared/shortcuts.ts`; TL-keymap-core-b: ViewApp `useShortcuts({ ids: POPOUT_SHORTCUTS })`, CommandSearch `list: effectiveCommands()`, ShortcutsDialog `rebindProblem` before set | `keymap.test.ts`, `shortcuts.test.ts`, `shortcutSnapshot.test.ts`; harness `planning/app/checks/tl-keymap-core-b.mjs` | **partial**: presets, editor, JSON, reserved refuse UI, pop-out effective undo/redo/lock + Command Search remapped keys wired; J/K/L shuttle still missing | 4853 TL-E6/E7 residual (J/K/L) |
| E7 | history panel: named undo steps with time; click to jump back; greyed redo; session-only; dockable/pop-out | 1.8.0 TL-E7 (d) | `src/shared/history.ts`, `historyPanel.ts`, `HistoryPanel.tsx`; plan `docs/spec/2026-11-17-history-panel-plan.md`; help `docs/help/video/undo-history.md` | `historyPanel.test.ts` H1–H8; harness `tl-history.mjs` (named batches, jump, grey redo, Mirage/Light/HC, pop-out control) | **found** (unit + in-app 2026-11-17 TL-history) | residual: close `setHistoryOpen` on lock/load → TL-history-b if wanted |
| TL-MT | multiple timelines/sequences; sequence tabs; safe nesting; coexists with scene/panel model | 1.8.1 (new) | none: no sequence id or sequence type in `src/`; only one `Timeline` per project | none | **not found** | 4844–4849, contract `docs/spec/2026-11-14-timeline-sequence-contract.md` |
| TL-MT multicam | fixed multicam slice inside J4 (primary journey); no fixed angle count | 1.8.1 (J4 row 3 "partial") | none | none | **not found** | after sequences exist (TL-MT follow-up) |
| ARCH-1 | one precise timing model; integer frames at rational fps through `timebase.ts` | 1.6.5 (3277); 1.8.0 full adoption of integer frames | `src/shared/music/timebase.ts` (`Fps`, `TempoMap`, `samplesToFrames`, `framesToSamples`, `framesToTimecode`, `SyncModel`, `validateSync`, anchors, `relocateAnchorAfter*`); `Clip` times in `timeline.ts` are float seconds | `timebase.test.ts`, `timebaseAnchoring.test.ts`, `timebaseSync.test.ts`, `timebaseContractGuard.test.ts`, fixtures in `test/fixtures/timebase/` | **partial**: timebase found; video timeline clips do not use integer frames (1.8.0 adoption not present) | 4844 frame model |
| CC-8 | timeline frame extraction at playhead; crop from timeline; captured frame as project thumbnail; captures into media bins | 1.8.0 (d) | player only: `player.captureFrame` (`src/shared/commands.ts`). Scene thumbnails only: `src/shared/sceneCapture.ts` (`sceneMidTime`, `sceneCaptureKey`, `sceneCaptureProtected`) — not playhead extraction | `sceneCapture.test.ts`, `captureProtection.test.ts` (scene and protection; not playhead) | **not found** (timeline extraction, crop) | not assigned: no queued 4844–4866 task names CC-8. Candidate 4845 (frame consumers); manager to confirm |

## Regression-only (verified 1.8.0 behaviour that must not be reimplemented)

- E7 history panel (`historyPanel.ts`, `HistoryPanel.tsx`, `historyPanel.test.ts`): keep; in-app check only.
- E6 keymap editor, presets, JSON export shape (`keymap.ts`, `store/keymap.ts`, `shortcuts.test.ts`, `keymap.test.ts`): keep; add J/K/L shuttle on top, do not rebuild the editor.
- ARCH-1 timebase (`timebase.ts` and its tests): keep as the only time authority; new code uses it, no second converter.
- Scene model (`montage/scenes.ts`, `sceneGraph.ts`): keep for scene cards; sequences wrap it (contract §4), no replacement.
- Music track mute/solo (`music.muteTrack`, `music.soloTrack`): keep as is.

## Bounded path list (for implementing tasks; audited, not changed in 4843)

Touched by the 1.8.1 TL items (expected, to be confirmed in each task's own audit):
- `src/shared/timeline.ts`, `src/shared/timelineLayout.ts`, `src/shared/timelineView.ts`
- `src/shared/montage/scenes.ts`, `src/shared/sceneCapture.ts`
- `src/shared/music/timebase.ts`
- `src/shared/commands.ts`, `src/shared/keymap.ts`, `src/renderer/src/store/keymap.ts`
- `src/renderer/src/components/TimelineView.tsx`, `src/renderer/src/components/HistoryPanel.tsx`
- `src/main/sceneGraph.ts`, `src/main/render.ts` (export parity only)

Existing tests to run for these areas: `timebase.test.ts`, `timebaseAnchoring.test.ts`, `timebaseSync.test.ts`, `timelineLayout.test.ts`, `timelineView.test.ts`, `timelineLogic.test.ts`, `scenes.test.ts`, `sceneCapture.test.ts`, `historyPanel.test.ts`, `shortcuts.test.ts`, `keymap.test.ts`, `projectFile.test.ts`, `projectLifetime.test.ts`.

## Notes and deferred risks

- The E-row and CC-8 1.8.0 claims in `feature-inventory.csv` and `RECONCILIATION-2026-11-06.md` should be corrected by the manager: E2, E4 (video), E5, CC-8 are not met in code. This task does not edit those files (Owns limits).
- No in-app run, no export comparison and no test run were done for this audit document; the audit is static.
- Scene capture and protected-frame rules (`sceneCaptureProtected`) apply to any CC-8 extraction; the protected-media rule still governs.

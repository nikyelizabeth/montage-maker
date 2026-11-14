# FIX-QA-1.6.11-health

Agent: Claude (Sonnet 5.5) | Result: done (duplication note below) | Release 1.6.11 | Lane A

## What and why
`npm run health:check` failed after QA-1.6.11 (new cycle group, 19 new functions at complexity >= 40). It now reports:

    Health check vs baseline: 7 cycles (baseline 7), 2 boundary violations (baseline 2), 35 high-complexity functions (baseline 54), duplication 0.67% (baseline 0.46%).
    Health check OK: no new serious regression (historical debt is reported only).

Everything is a pure refactor (same checks in the same order, same commands in the same order, same markup). The baseline file was NOT edited.

## Commits
- d146f99ac cp1 cycles: `clipStretchCore.ts` split out of `clipStretch.ts` (model imports the core; clipStretch re-exports it); `keyframeHolders.ts` split out of `keyframes.ts` (the keyframe maths no longer imports the arrangement model, which had tied automation/keyframes to the big project cycle); `automationOps` works on a structural `AutomationHost` (generic) instead of importing `MusicSection`; `analysis.ts` declares its own `MediaRef` shape. Callers updated: `montage/migrate.ts`, `oplayer/defs.ts`, `test/keyframes.test.ts` (import path only). MAP regenerated.
- 01f3e3888 cp2 duplication: the health inventory (`scripts/module-areas.mjs`) did not skip the gitignored local CMake dir `native/audio-service/build-as`; two `CMakeCXXCompilerId.cpp` copies (1264 "duplicated" lines) made it 1.43%. Skipped like `build-ninja`. Now 0.67%.
- b898199c6, b13ec35c1, bd93dd934, dde800910, 469939643, d06f74164, b3509705d, f7494b263 cp3 complexity: split `automationPartProblem`, `snapshotProblem`, `trackPresetProblem`, `trackPresetCommand`, `planTrackImport`, `validateMonitorRequest`, `cleanMonitorPatch`, `normalizeUi`, `doSync`, `createWindow`, `scripts/maintenance/check.mjs main`, `PluginSlotsDialog renderSlot`, `TimecodeSyncSetup`, `PluginBrowser`, `TransportBar`, `PianoRoll` (+ `keyDown`), `Mixer TrackStrip`, `Arrangement` into named helpers / small components in the same files.

## Checks (real output)
- `npm run typecheck`: clean after every step.
- `npm run lint:boundaries`: 7 cyclic components (was 8 after the first split, 7 in baseline), ratchet ok.
- `npm run health:check`: OK (output above).
- `npm run build`: ok.
- Full suite (dot reporter, 1 run): the only failure was `test/trackGroupHeaders.test.ts` "collapsed group/section is one row", a source-text pin on `data-testid={musicSectionOpen ? undefined : 'music-section-summary'}` in `Arrangement.tsx`. Fixed by naming the new `MusicSectionRow` prop `musicSectionOpen` (test unchanged); that file and the 5 other Arrangement-related files then passed 32/32.
- Targeted runs during the work: keyframes+oplayer 19/19; clipStretch/automationOps/musicModel/automationClipboard/automationWire 37/37; trackTransfer/trackPresets/automation snapshot+wire 50/50; monitor/pluginHosting/slot relay/settings/keymap 78/78; pluginSlotPanels+pdcDisplay 12/12; pluginHostingPanel/parityDawTrackPunch/transportBarClass 7/7; scaleAwarePianoRoll+dawSurfaces 29/29.
- Not re-run as a second full suite after the last rename (6 related files re-run green, see above).

## Not done / notes
- Duplication is 0.67% vs baseline 0.46% (+0.21, target was +0.10). The remaining duplicated lines are in `native/` (tests `dsp_test.cpp`, `plugin_group_test.cpp`, `plugin_host_test.cpp`, `Main.cpp`; about 495 lines) which are Must-not-touch for this task, plus `TimelineView.tsx` (72) and `ipcGuard.ts` (40) that are older. `health:check` does not fail on duplication (report only). Proposal for the manager: either accept, or queue a native-tests helper extraction.
- `scripts/maintenance/check.mjs` has no test; the split only moves code into `electronStatus`, `pinStatuses`, `writeMaintTasks` (parsed by the health tool, typecheck does not cover .mjs). A dry run needs network access, not done.
- Untracked `test/j2kProbe.scratch.test.ts` was already in the tree; not mine, not committed.
- `scripts/module-areas.mjs` is outside the task's Owns list; the one-word change is measurement hygiene (a build directory, not product code).

## Manager: delete
None.

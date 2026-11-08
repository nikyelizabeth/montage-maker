Task: UI13-detached-parity · Result: partial

Changes:
- `src/shared/workspace.ts`: registry of 12 DAW window kinds (`FUTURE_KINDS`) as disabled entries (`ENABLED_FUTURE_KINDS` empty), `isFutureKind`, `isOpenableKind`, `openableKeys` (drops unknown/disabled keys).
- `src/shared/types.ts`, `src/shared/layoutPrefs.ts`: `StudioLayout.detached` (window keys per workspace); `normalizeStudios` keeps only openable keys.
- `src/shared/workspaceMode.ts`: `switchStudioLayouts` saves the leaving workspace's detached windows; new `studioWindowPlan` (which windows to dock/open on entering a workspace; never-visited workspace changes nothing).
- `src/renderer/src/App.tsx`: `switchStudio` docks/reopens windows per that plan; project stays open.
- `src/renderer/src/ViewApp.tsx`: detached header no longer falls back to the full file path (shows project name only).
- `test/detachedParity.test.ts` (new, 4 tests); `planning/app/checks/ui13-run.mjs` (in-app check).

Commits: c0e2d2a UI 1.6.2: UI13-detached-parity Detached windows parity, per-workspace detached windows, disabled DAW window kinds

Checks: typecheck clean. New + workspace tests 20/20. Full `npm test`: 1662 tests, 1661 pass, 0 fail (1 skipped). `npm run build` ok.

Agent findings: none consulted.

Deviations / open questions:
- Most of the item already existed from earlier steps (themes/tokens followed by `followAppearance`, shared Inspector state, `DetachedRail` dock indicators, Preview reclaiming space, window titles "<Panel> · Montage Maker"); I verified rather than rebuilt them.
- Per-workspace windows store window keys only (no bounds/monitors); Music/Combined switching is only active when the DAW flag is on, so the in-app switch is untested (pure logic is tested). Bounds/monitor memory per workspace is not done.
- Scroll position across dock/undock is not preserved: a detached window is a separate renderer, so the in-memory `scrollMemory` does not carry over (Inspector's own saved scroll state is shared). Not done.
- DPR 1.5 not run (the harness has no DPR override). No layout was changed.
- Toolbars/empty states in detached windows were not changed; the Timeline window shows the same TimelineView.

In-app checks (ui13-run.mjs, fresh instance, Advanced, project "ui13"):
- 1280x720 docked/detached Properties, Timeline, Library: pass. Detached windows themed like the main window (light/purple), header shows name without path, rails show with Focus/Dock buttons, Preview widened. Shots: `planning/app/shots/162-UI13-detached-parity-1280-{docked,window-properties,window-timeline,window-library,main-after-*}.png`
- 1920x1080: pass (same, rails 1001 px tall / 1920 wide). Shots: `planning/app/shots/162-UI13-detached-parity-1920-*.png`

Manual checks needed: dark theme in a detached window; Music/Combined switch restoring windows once the DAW flag is on; scroll position after dock/undock.

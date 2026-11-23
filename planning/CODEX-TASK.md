## STATE (updated 2026-11-23 by Claude)
Last commit: (this commit) MX-clip-launcher-playback-live cp1
Done: cp1 export entry `withSessionActions` (clipLauncher.ts)
Next action: cp2 live snapshot + Session tab Launch/Stop scene, needs native scheduling + hw.ps1 (harness paused); see queue follow-up MX-clip-launcher-playback-livea
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Id: MX-clip-launcher-playback-live
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: medium
Overlap-ok: yes
Depends: MX-clip-launcher-playback
Owns: src/shared/audioGraph.ts; src/shared/audioPlayback.ts (launcher input only); native/session scheduling hooks on the existing timebase; src/shared/music/clipLauncher*.ts; src/renderer Music ClipLauncherPanel.tsx only; test/clip-launcher*.test.ts; docs/MAP.md if regenerated; planning/reports/MX-clip-launcher-playback-live.md
Must-not-touch: other MX-* UI files; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; Ableton Link GPL; second clock; record-to-arrangement; hardware settings
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/clip-launcher*.test.ts test/audioGraph*.test.ts; qaUi/shortcutSnapshot/automation*/uiSecurity* set; native via hw.ps1
Patent: PATENT-CHECKLIST B.4 session clip launch + follow: attorney before public build; private OK

# Goal
Finish what MX-clip-launcher-playback left: `withLauncherClips` (audioGraph.ts) exists and is proven exact; it is not yet called by export, and live launch is missing.

# Checkpoints
1. Export wiring: an export/offline-graph entry accepts launcher actions (scene + tick list) and calls `planSession` + `launchPlacements` + `withLauncherClips` using `sectionClipLengthTicks` and the section's clip sources. Done when a test exports a section with actions and the graph equals hand-placed clips.
2. Live: immutable `LauncherSnapshot` built off the audio thread; Launch/Stop scene control in the Session tab; callback reads the snapshot only (no alloc/lock/IPC). Done when hw.ps1 shows launch on the next quantized bar and the tab marks the playing scene. If native scheduling is infeasible, ship export only and say so in help.
3. Typecheck, targeted tests, qaUi set, regenerate MAP, commit.

# Manager decisions
- Same timebase as the arrangement; follow = stop / nextScene / repeat; record-to-arrangement stays deferred; nothing in exposed-commands.json; behind `musicStudio`.

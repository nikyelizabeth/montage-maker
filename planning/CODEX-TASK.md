## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (MX-clip-launcher-playback: withLauncherClips)
Done: checkpoint 1 (export adapter + exactness test, tempo ramp)
Next action: follow-up queue/2300a13c wires export and builds live launch (checkpoint 2)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: MX-clip-launcher-playback
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: medium
Overlap-ok: yes
Depends: MX-clip-launcher
Owns: src/shared/audioGraph.ts (launcher placements into the offline graph only); native/session scheduling hooks only as needed on the existing timebase; src/shared/music/clipLauncher*.ts; src/renderer Music clip-launcher view (ClipLauncherPanel.tsx only); test/clip-launcher*.test.ts; docs/MAP.md if regenerated; planning/reports/MX-clip-launcher-playback.md
Must-not-touch: other MX-* UI files; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; Ableton Link GPL; second clock; launcher record-to-arrangement (deferred); hardware settings
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/clip-launcher*.test.ts test/audioGraph*.test.ts; node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts; native via hw.ps1 if scheduling touched
Patent: PATENT-CHECKLIST B.4 session clip launch + follow: attorney before public build; private OK

# Goal
Finish the MX-clip-launcher slice: the model, quantize, follow, `setLauncher` command and Session grid are done (see planning/reports/MX-clip-launcher.md). Missing: (1) export of launched material through the existing offline graph, (2) live launch during playback.

# Checkpoints
1. Export: feed `launchPlacements(map, planSession(...))` (clipLauncher.ts) into the offline audio graph (`MusicSectionInput` in src/shared/audioGraph.ts) as extra clip placements, never writing the arrangement. Done when a fixture proves the exported samples of a launched scene equal the same clips placed by hand at the planned sample positions (exact), including a tempo-ramp project.
2. Live: arm a `LauncherSnapshot` (armed data, not paths; immutable, built off the audio thread) and a Launch/Stop scene control in the Session tab; callback only reads the snapshot (no alloc/lock/IPC). Done when the control launches on the next quantized bar in a native/hw.ps1 fixture and the Session tab shows which scene is playing. If native scheduling is not feasible, ship export only and say so in help.
3. Typecheck, the targeted tests, qaUi set, regenerate MAP, commit.

# Manager decisions
- Same timebase as the arrangement, no launcher clock. Follow = stop / nextScene / repeat only. Record-to-arrangement stays deferred (1.8.7b).
- Nothing in exposed-commands.json; stays behind `musicStudio`.

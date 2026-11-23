# Task

Status: queued
Id: MX-clip-launcher-playback-livea
Release: 1.8.7
Lane: A
Model: opus
Size: medium
Depends: MX-clip-launcher-playback-live; planning/NO-APP-HARNESS removed (needs hw.ps1)
Owns: src/shared/audioPlayback.ts (launcher input only); native/session scheduling hooks on the existing timebase; src/shared/music/clipLauncher*.ts; src/renderer Music ClipLauncherPanel.tsx only; test/clip-launcher*.test.ts; docs/MAP.md; planning/reports/MX-clip-launcher-playback-livea.md
Must-not-touch: same as parent

# Checkpoints
1. Immutable `LauncherSnapshot` built off the audio thread; the callback reads it only (no alloc/lock/IPC). Done when hw.ps1 shows a launch on the next quantized bar.
2. Session tab Launch/Stop scene control marking the playing scene. If native scheduling is infeasible, ship export only and say so in help.
3. Typecheck, clip-launcher tests, qaUi/shortcutSnapshot/automation*/uiSecurity* set, regenerate MAP, commit.

# Manager decisions
- Export entry `withSessionActions` already landed (parent cp1). Same timebase, no second clock, nothing in exposed-commands.json, behind `musicStudio`.

## STATE (updated 2026-11-20 by claude-opus)
Last commit: 4f4f5e700 1.6.11 mixer: MX2j cp3 Solo mode (In place | AFL | PFL) in the Monitoring Speakers box + Ctrl K music.soloMode cycle
Done: cp1 (7d2cff728), cp2 (0743b6189), cp3 (4f4f5e700); UIREVIEW 395075e06 PASS (re-promoted after completion, verified on HEAD)
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none of this task's (entry tree dirty: planning/app, docs/HEALTH.md, docs/journeys/results, planning runner edits; not committed by me)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: MX2j-afl-pfl-solo-playback-wiring
Release: 1.6.11
Lane: A
Size: medium
Depends: MX2i-monitoring-solo-feedback-ui
Owns: src/shared/audioPlayback.ts, src/main/audioPlaybackIpc.ts, src/main/audioEngine.ts, src/main/audio/*, src/shared/monitorSection.ts, src/renderer/src/components/music/MonitorPanel.tsx, src/renderer/src/store/musicMonitor.ts, src/renderer/src/styles.css (monitor rules only), src/shared/commands.ts (music.soloMode only), src/renderer/src/store/musicShortcuts.ts, docs/help/music/monitoring.md, test/monitor*.test.ts, test/audioPlayback*.test.ts, test/fixtures/shortcut-snapshot.json, test/studioNav.test.ts, docs/spec/2026-11-03-ui-command-map.md, planning/app/checks/mx2i-monitor-panel.mjs
Must-not-touch: stable 1.2.0 data, native/ (the engine side of the tap is done: setTrack `tap` 0/1/2, MonitorMix solo bus), RtEngine.h render path, export/render solo behaviour (src/shared/audioRender.ts)

## Context
MX2i built the native AFL/PFL solo tap (ca7310d8), the feedback guard (6b79c744), the main monitor control + IPC (1bb6bec0) and the Monitoring panel (cp3b commit). What is missing: nothing in the app ever selects AFL/PFL, so the engine tap is never used. `resolveSolo` / `soloTapMode` (src/shared/monitorSection.ts) and `setMonitorSoloActive` (src/main/audio/monitorBridge.ts) exist and are tested but unwired.

## Checkpoints (done when ...)
1. cp1 solo mode setting: `SoloMode` ('in-place' default | 'afl' | 'pfl') + exclusive flag held in main's MonitorControl state (window setting, not saved in the project), patchable via `audio:monitor:set { soloMode, soloExclusive }`. Done when: test/monitorControl.test.ts covers clean/apply of the new fields.
2. cp2 playback wiring: when the mode is AFL/PFL, the live graph ignores track solo for the main mix (audible = !mute, per `resolveSolo`), and each track gets `setTrack { tap: soloTapMode(...) }` on sync and on solo changes; `setMonitorSoloActive(anyTap)` is called. In-place keeps today's behaviour exactly. Done when: a unit test shows (a) in-place graph unchanged vs. before, (b) AFL: main graph has no solo applied and the soloed track gets tap 1, PFL tap 2, (c) un-solo sends tap 0 and solo-active false.
3. cp3 UI + help: Solo mode SegmentedControl (In place / AFL / PFL) in the Monitoring panel Speakers box, Ctrl K `music.soloMode` cycle (no default key), "Speakers play the solo bus" line already in the panel; help page section re-added (it was removed from docs/help/music/monitoring.md because AFL/PFL was not reachable). Harness: extend planning/app/checks/mx2i-monitor-panel.mjs (AFL selected -> main state soloMode 'afl'), shots in every theme. Full npm test + build before the last commit. Queue `3586b4ea1-UIREVIEW-MX2j` after.

## Manager decisions already made (Claude decisions, MX2i)
- Exports never follow AFL/PFL: they keep today's in-place solo rule (audioRender.ts untouched). Monitoring never enters the track graph.
- The solo bus goes to the main monitor bus only (no separate solo output assignment).
- No default keyboard shortcuts for monitoring commands (Ctrl K only) to avoid key conflicts.
- Monitor settings are per window session, not saved in the project.

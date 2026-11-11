## STATE (updated 2026-11-10T23:59 by claude-opus)
Last commit: (this commit) FIX-mixer-fader-alignment-overflow-c cp1-3
Done: cp1 (rect test 88/88), cp2 (side-by-sides read, overflow fixed), cp3 (drawer decision, pop-out shared Mixer, full npm test, UIREVIEW queued)
Next action: none — task done; UIREVIEW 3554n1b1 queued
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: FIX-mixer-fader-alignment-overflow-c
Release: next private build
Lane: A
Size: medium
Depends: none
Owns: src/renderer/src/components/music/Mixer.tsx, MixerPanel.tsx, MixerDrawer.tsx, ViewPanels.tsx, strip CSS in styles.css, tests, planning/app/checks, planning/reports
Must-not-touch: audio engine, gain/pan math, automation data, track-header sliders

# Goal
Real-app proof for FIX-mixer-fader-alignment-overflow-b (code for checkpoint 2 is committed; see planning/reports/FIX-mixer-fader-alignment-overflow-b.md).

## Checkpoints
1. Harness check (copy fixture to temp first, via planning/hw.ps1): Music page mixer and Music Video "Full mixerâ€¦" panel at 1366x768, 1920x1080, 1366x620, 100/125/150%, mirage + light, mute on/off. Done when every strip fader track/thumb and the master are inside their strip and the viewport, faders share top/bottom within 1 px, and shots exist in planning/app/shots.
2. Side-by-side shots Music vs Music Video mixer (same project and size). Fix any overflow found (panel width, strip clipping). Done when both shots are read and compared in the report.
3. Decide with evidence whether MixerDrawer strips should also become `music/Mixer`-based; full npm test + typecheck; UIREVIEW queued per rules.

## Manager decisions
- Video-only sections stay in MixerPanel; the song section is the shared `Mixer`.

## Manager 2026-11-10 23:12
The real-app harness IS allowed in unattended sessions. Do not skip it. Allowed commands: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/app/start.ps1` (and `... start.ps1 -Fresh`), `powershell -NoProfile -ExecutionPolicy Bypass -File planning/app/stop.ps1`, and `node planning/app/<script>.mjs` / `node planning/app/checks/<name>.mjs` (write a new check script under planning/app/checks/). Use the exact command forms above (the permission list matches them literally). Copy shared fixtures to a temp folder before opening them. This task is NOT done without: the rect test results at every listed size/scale, side-by-side Music vs Music Video full-mixer shots, mute off/on shots, and you have looked at each shot with Read. Also make the bottom drawer strips (MixerDrawer) and the popped-out mixer (ViewPanels) use the shared strip component.

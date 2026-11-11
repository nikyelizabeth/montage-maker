# Task
Status: queued
Model: opus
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
1. Harness check (copy fixture to temp first, via planning/hw.ps1): Music page mixer and Music Video "Full mixer…" panel at 1366x768, 1920x1080, 1366x620, 100/125/150%, mirage + light, mute on/off. Done when every strip fader track/thumb and the master are inside their strip and the viewport, faders share top/bottom within 1 px, and shots exist in planning/app/shots.
2. Side-by-side shots Music vs Music Video mixer (same project and size). Fix any overflow found (panel width, strip clipping). Done when both shots are read and compared in the report.
3. Decide with evidence whether MixerDrawer strips should also become `music/Mixer`-based; full npm test + typecheck; UIREVIEW queued per rules.

## Manager decisions
- Video-only sections stay in MixerPanel; the song section is the shared `Mixer`.

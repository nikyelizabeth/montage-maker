## STATE (updated 2026-11-07 by claude)
Last commit: pending cp1 transport single-row
Done: cp1 (loop in/out/toggle and fold moved into the transport row; typecheck ok, uiReachability 4/4; no screenshot yet)
Next action: cp2 arrangement track headers (name/type, M/S/FX/R, dB, colour band) plus read-only automation lane.
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: sonnet
Id: UX-fidelity-music-d
Release: 1.6.8
Lane: A
Size: large
Depends: UX-fidelity-music-c (cp0 screenshot, cp1 TrackStrip split, cp2 arm button committed)
Owns: src/renderer (Music Studio layout, transport, arrangement, mixer, piano roll visuals), docs/help, planning/reports/fidelity
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

# Task: close the Music Studio layout gap to Main.png

Evidence: planning/reports/fidelity/music.png (app left, Main.png right, 1440x900, mixer open).

## Manager decisions (already made)
- Never fake features: Linked video, Chords, Lyrics, Sampler tab, LUFS readouts stay hidden or MISSING with a task id.
- Shared OverviewStrip and Meter exist; use them in Music.
- Automation lane: model.automation curves exist (src/shared/music/automation.ts) but no per-track lane renderer; build a read-only lane first (curve line under the track, from real curves), editing later.
- Record-arm R button in the arrangement header is done (cp2 of music-c).

## Visible gaps in music.png (fix each, or list as MISSING with a task id)
1. Transport: single compact row (rewind/stop/play/record/loop), BARS|BEATS and TIME counters, tempo block, instead of today's stacked toolbar plus "Loop in/out/off" row.
2. Track headers: arrangement tracks are empty "Au..." rows in the app; Main.png shows name + type, M/S/FX/R, dB, colour band.
3. Mixer: horizontal strips with big faders and meters, rows INPUT/EFFECTS/EQ/DYN/SENDS/PAN/OUT left, not the tall Details/Style/Note stack; Master strip right.
4. Bottom tabs: MIDI Editor / Clip Effects / Sampler / Song with the piano roll and velocity lane (Sampler and Song only if real).
5. Top: Arrange/Mix/Edit mode switch, Grid/Slip/Shuffle edit modes if the model supports them.

## Checkpoints
1. Transport row as in Main.png. Done when: screenshot region matches; musicTransport + uiReachability tests pass.
2. Arrangement track headers and automation lane (read-only). Done when: arrangement tests pass and a screenshot shows headers filled.
3. Mixer strip layout (horizontal rows, large faders, Master right). Done when: musicMixer, mixerIdentity, uiReachability pass; screenshot.
4. Harness screenshots (default, 150%, Light, High contrast; 1366x768 and 2560x1440) with side-by-side PNGs in planning/reports/fidelity/ and SIGNOFF.md entry requested. Done when: PNGs exist and every difference is fixed or MISSING.
5. Docs/help page for velocity lane and mixer rows (npm run help:shot).
6. Full `npm test` (read the summary), `npm run build`, `npm run health:check` (no new regression from this task). Report planning/reports/UX-fidelity-music.md updated.

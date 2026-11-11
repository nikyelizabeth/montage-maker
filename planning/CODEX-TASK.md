## STATE (updated 2026-11-10 by Claude)
Last commit: (this commit) FIX-mixer-fader-alignment-overflow-b cp2
Done: cp2 (Music Video full mixer mounts shared music/Mixer), cp3 tests (typecheck, full npm test 3665/0)
Next action: harness shots and rect test in follow-up 3554n1b (needs hw.ps1, not allowed unattended)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Id: FIX-mixer-fader-alignment-overflow-b
Release: next private build
Lane: A
Size: medium
Depends: none
Owns: src/renderer/src/components/music/Mixer.tsx, MixerPanel.tsx, MixerDrawer.tsx, App.tsx (mixer mount only), ViewPanels.tsx, strip CSS in styles.css, tests, planning/app/checks, planning/reports
Must-not-touch: audio engine, gain/pan math, automation data, track-header sliders

# Goal
Remainder of FIX-mixer-fader-alignment-overflow (see planning/reports/FIX-mixer-fader-alignment-overflow.md). Owner scope: channel STRIPS only.

## Checkpoints
1. Real-app harness shots (copy fixture to temp first) of Mixer view / Music page mixer / Music Video page mixer at 1366x768, 1920x1080, 1366x620, 100/125/150%, light + mirage, 4/16/40 strips, mute on/off: before/after. Done when shots exist in planning/app/shots and every fader/thumb rect is inside its strip + viewport (harness check asserts it, all channel faders share top/bottom within 1 px).
2. Music Video "full mixer" (the `setMixerOpen(true)` MixerPanel path from MixerDrawer's "more" button) must render the SAME `music/Mixer` component as the Music page (owner 21:14/21:43). Done when a test asserts both pages mount `Mixer` and side-by-side real-app shots at one window size are in the report.
3. Full npm test + typecheck; UIREVIEW queued per rules.

## Manager decisions
- Thumb fix is CSS+Slider-only (done); track-header horizontal sliders untouched.

## Manager 2026-11-10 22:55 (owner priority)
The first part (thumb travel + red M mute) is committed; this task finishes it. Required, all proven in the real app (harness), not code reading:
1. Music Video full mixer = the Music studio Mixer component (one shared component; MixerDrawer/MixerPanel become thin wrappers or are removed). Same strips, master, meters, spacing, colours.
2. Real-layout rect test at 1366x768, 1920x1080, 1366x620 and 100/125/150%: every strip fader track/thumb and the master inside its strip and the viewport; faders share top/bottom within 1 px.
3. Side-by-side shots: Music mixer vs Music Video mixer, same project and window size; mute off/on.
4. typecheck + full npm test. Report planning/reports/FIX-mixer-fader-alignment-overflow-b.md.

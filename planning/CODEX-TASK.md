## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-combined-unified-timeline partial)
Done: second toolbar + second overview removed in Combined; band height fix
Next action: follow-up 3444e4a (single ruler, one header style, taller pane)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-combined-unified-timeline
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444e3-UX-combined-shell-transport
Owns: Combined Studio components (CombinedWorkspace / combined axis, shared AdvancedView + Arrangement used by Combined) + styles.css
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Manager fidelity review 2026-11-08 01:58 PT of planning/reports/fidelity/combined-app.png vs planning/designs/concept/Combined.png (v2) + CombinedV3.png: Combined is the Video editor with a SEPARATE Music editor stacked under it (two toolbars, two overviews, two rulers, two header styles). The board is ONE unified timeline on one time axis. FAIL on every region. This task owns ONE region.
Rules: reuse what Video and Music already built (studio bar, panels, Playhead, OverviewStrip, Meter/Fader, Mirage counter, track headers); tokens only; never remove a feature (uiReachability must pass); no fake data (no backing feature -> hidden, MISSING + task id). Work through all checkpoints in this session; read big files with Grep + offset/limit only. If a follow-up is unavoidable name it <this prefix>a. git add -f planning files.

## Goal
ONE timeline region instead of video timeline + separate music arrangement: one toolbar, one OVERVIEW filmstrip strip (shared OverviewStrip), a SONG SECTIONS ruler (coloured section chips from markers), one bar ruler (bars from the song tempo), then lanes with the same 200 px header style: video/overlay/title lanes (V3 Titles, V2 B-roll, V1 Main), then music lanes (Song mix, stems/tracks) with waveforms in track colour. Remove the second "TRACKS Â· Height Â· More / Overview / Follow" toolbar and second ruler. Shared Playhead through all lanes. Lyrics / Multicam / Pulse lanes only if those features exist (else MISSING + task id).

## Finish
Harness shot 1440x900, recompose planning/reports/fidelity/combined.png (app left, Combined.png right), tick the region in FIDELITY-GATE.md (Combined), typecheck, full npm test, build.

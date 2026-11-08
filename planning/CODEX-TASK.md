## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-combined-shell-transport)
Done: studio bar transport + counters docked in Combined, shot, gate ticked, typecheck/test/build
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-combined-shell-transport
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444e2-UX-combined-fixture
Owns: Combined Studio components (CombinedWorkspace / combined axis, shared AdvancedView + Arrangement used by Combined) + styles.css
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Manager fidelity review 2026-11-08 01:58 PT of planning/reports/fidelity/combined-app.png vs planning/designs/concept/Combined.png (v2) + CombinedV3.png: Combined is the Video editor with a SEPARATE Music editor stacked under it (two toolbars, two overviews, two rulers, two header styles). The board is ONE unified timeline on one time axis. FAIL on every region. This task owns ONE region.
Rules: reuse what Video and Music already built (studio bar, panels, Playhead, OverviewStrip, Meter/Fader, Mirage counter, track headers); tokens only; never remove a feature (uiReachability must pass); no fake data (no backing feature -> hidden, MISSING + task id). Work through all checkpoints in this session; read big files with Grep + offset/limit only. If a follow-up is unavoidable name it <this prefix>a. git add -f planning files.

## Goal
Studio bar per Combined.png: logo, Music/Video/Combined tabs (Combined active), project title + saved, then the transport cluster in the bar: to-start, play (pink), record, loop + Mirage counter blocks BAR | BEAT, TIMECODE, TEMPO Â· KEY (Share Tech Mono); right side Focus F, Share preview (only if built), Export video (pink). The preview's own transport row shrinks to aspect chips (16:9 / 9:16 / 1:1) + captions/scopes toggles that exist.

## Finish
Harness shot 1440x900, recompose planning/reports/fidelity/combined.png (app left, Combined.png right), tick the region in FIDELITY-GATE.md (Combined), typecheck, full npm test, build.

## STATE (updated 2026-11-07 by Claude)
Last commit: 3583bbbc CP4 section strip
Done: CP1-CP6 (partial on fidelity: drawer-open squeeze, 22 px text rows, ruler restyle -> queue 3444c9b-UX-video-timeline-tracks-d). Select/Trim and BAR|BEAT|TICK MISSING.
Next action: none for this task; follow-up 3444c9b runs next. Full npm test 2858/2859 pass 0 fail; build ok.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-video-timeline-tracks-c
Release: 1.6.8
Lane: A
Size: large
Depends: UX-video-timeline-tracks-b
Owns: Video Studio Advanced timeline presentation (src/renderer/src/components/TimelineView.tsx, OverviewStrip.tsx, AdvancedView.tsx, ui/ timeline pieces, src/shared/timelineView.ts, their CSS)
Must-not-touch: native/, export pipeline, project format, Quick (wizard) mode behaviour

## Why
Remainder of UX-video-timeline-tracks-b after CP1 (commit bfdcde49: M/S/label hover tips and header shot planning/app/shots/ux-video-timeline-headers.png).

## Checkpoints (each: commit, typecheck, relevant tests)
2. Clip row heights: video ~34 px, audio ~28 px at default zoom. Done when: screenshot shows them and timelineView tests pass.
3. One 150 px header row per track for Music/Overlays/Text (colour band, name, sub-label, M/S) instead of the old tree group rows with ~75 px labels. Done when: screenshot with the mixer drawer closed.
4. Section ruler (Intro/Road/Coast from markers/sections when present) above the time ruler. Done when: unit test for section derivation + screenshot.
5. Shared Playhead flag/glow; Select/Trim tool modes only if the mode exists (else MISSING). BAR|BEAT|TICK block next to TIMECODE only when the project has music. Done when: screenshot.
6. Re-run ux-video-fidelity-shot.mjs with the mixer drawer OPEN, recompose reports/fidelity/video-advanced.png (app left, board right), tick the Video checklist, full npm test + build.

## Manager decisions
- Lock and FX buttons stay MISSING (PanelConfig has no lock/FX flag). Do not fake them.
- M/S show only when label width >= 120 and row height >= 18; sub-label only when row height >= 28.
- BAR|BEAT|TICK hidden when the project has no music.
- Header canvas drawing and hit tests live in TimelineView.tsx (headerCtl, headerBtnAt, hover()); the hover tips already exist.

## Manager plan (23:22 PT) — do this in THIS session, no follow-up
The large timeline rework is expected and approved; it is the main remaining Video gap. Keep the data model (Backgrounds / Panels / Music / Overlays / Text groups) — only change how they are drawn:
1. Header column: replace the tree labels with one 150 px header per row (colour band from the studio palette per group, name, sub-label e.g. "Auto media", M/S where sound exists; Lock/FX only if the feature exists, else MISSING). Collapse arrows stay inside the header.
2. Row heights: video/panel rows ~34 px with filmstrip thumbs (existing thumbnail cache), audio rows ~28 px with real waveforms (existing waveform cache), text/overlay rows ~22 px clips with label.
3. Rulers: section ruler above the time ruler from markers/sections if present; time ruler restyled per TimelineElementsV1.
4. Playhead: shared <Playhead> overlay (already mounted) with flag head.
5. Counter: BAR|BEAT|TICK block beside TIMECODE only when the project has music.
6. Shot with mixer drawer open, recompose video-advanced.png, gate checklist, typecheck, full npm test, build.
Work in small commits inside the session (one per step), verify each with the existing harness. Only stop early for a real blocker.
Note: planning/ edits are committed with git add -f (planning/ is gitignored) — do that for report/STATE so they are not lost.

## STATE (updated 2026-11-07 by claude)
Last commit: ec120263 1.6.8 UX: mixer drawer room from preview, Text/Overlay rows 22 px, restyled time ruler
Done: cp1, cp2, cp3 (shot), cp4 (npm test 2858/2859, build ok)
Next action: manager sign-off of planning/reports/fidelity/video-advanced-app.png
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-video-timeline-tracks-d
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-video-timeline-tracks-c
Owns: Video Studio Advanced timeline presentation (src/renderer/src/components/TimelineView.tsx, AdvancedView.tsx, src/shared/timelineLayout.ts, timelineVisuals.ts, their CSS, MixerDrawer layout)
Must-not-touch: native/, export pipeline, project format, Quick (wizard) mode behaviour

## Why
Remainder after UX-video-timeline-tracks-c (commits 7f2266d5, 0b8df500, 3583bbbc). Fidelity shot with the mixer drawer OPEN still FAILs: the drawer squeezes the timeline to ~100 px so Backgrounds/Panels rows scroll out of view.

## Checkpoints (each: commit, typecheck, relevant tests)
1. Mixer drawer open must leave room for the Panels group: cap the drawer height (or let the timeline min-height win) so at least header + 1 panel row + Music are visible at 1440x900. Done when: ux-video-fidelity-shot.mjs shot shows a panel row with filmstrip and Music row with the drawer open.
2. Text/Overlay clip rows ~22 px (TEXT_H 16 -> 22) with labels; keep hit tests (textPointerDown, ovPointerDown, bottomLayout) consistent. Done when: timelineView + timelineLayout tests pass and shot shows them.
3. Time ruler restyle per TimelineElementsV1 (tick/label style); Playhead flag head check against board. Done when: side-by-side PNG in reports/fidelity/video-advanced.png and a SIGNOFF row request.
4. Full npm test + build.

## Manager decisions
- Lock/FX stay MISSING (no per-panel/track state). Select/Trim tool modes MISSING (no mode exists). BAR|BEAT|TICK MISSING (video projects store no tempo); do not fake.
- Group fold rows (arrow, count, +) are kept; they carry the collapse and add features.
- Section strip = named range markers only (sectionBands in timelineVisuals.ts).
## Manager plan (23:22 PT) â€” do this in THIS session, no follow-up
The large timeline rework is expected and approved; it is the main remaining Video gap. Keep the data model (Backgrounds / Panels / Music / Overlays / Text groups) â€” only change how they are drawn:
1. Header column: replace the tree labels with one 150 px header per row (colour band from the studio palette per group, name, sub-label e.g. "Auto media", M/S where sound exists; Lock/FX only if the feature exists, else MISSING). Collapse arrows stay inside the header.
2. Row heights: video/panel rows ~34 px with filmstrip thumbs (existing thumbnail cache), audio rows ~28 px with real waveforms (existing waveform cache), text/overlay rows ~22 px clips with label.
3. Rulers: section ruler above the time ruler from markers/sections if present; time ruler restyled per TimelineElementsV1.
4. Playhead: shared <Playhead> overlay (already mounted) with flag head.
5. Counter: BAR|BEAT|TICK block beside TIMECODE only when the project has music.
6. Shot with mixer drawer open, recompose video-advanced.png, gate checklist, typecheck, full npm test, build.
Work in small commits inside the session (one per step), verify each with the existing harness. Only stop early for a real blocker.
Note: planning/ edits are committed with git add -f (planning/ is gitignored) â€” do that for report/STATE so they are not lost.

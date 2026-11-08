## STATE (updated 2026-11-07 by claude)
Last commit: see git log (1.6.8 UX: Advanced timeline finish, UX-video-timeline-finish)
Done: CP1, CP2, CP3, CP4, CP5
Next action: none; task complete (Select/Lock/FX have no task yet, see planning/reports/UX-video-timeline-finish.md)
Failing: test/ui/qaUi.test.ts controls scan: PianoRoll.tsx 12 raw controls, allowed 11 (from b08bb5a6, not this task)
Files in progress (uncommitted): none of mine

# Task

Status: done
Model: sonnet
Id: UX-video-timeline-finish
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: src/renderer/src/components/AdvancedView.tsx, TimelineView.tsx (draw only), styles.css
Must-not-touch: timeline data model, native/, export, project format

## Why
Manager review 23:33 PT of planning/reports/fidelity/video-advanced-app.png vs VideoEditor.png. Mixer drawer, 150 px headers, ruler and playhead flag are in. Remaining gaps â€” finish ALL of them in this session (no follow-up file; the work is small and scoped):

## Checkpoints
1. Preview size: opening the mixer drawer must NOT shrink the preview (today it drops to "Fit 7%"). As in the board, the drawer takes its height from the TIMELINE area (timeline rows scroll), preview keeps >= 45% of the window height. Revert cp1 of 3444c9b (`DRAWER_EXTRA` from preview) accordingly.
2. Group rows: hide empty groups (e.g. "Backgrounds (0)", "Overlays (0)") behind a single small "+ Add track" row at the bottom; non-empty group label rows become a thin 14 px divider inside the header column (no â–¾ tree look in the clip area).
3. Section ruler: a 16 px row above the time ruler showing sections/markers (coloured chips like the board: Intro / Road / Coast â€” Chorus / Night) when the project has markers; nothing when it has none.
4. Counter: BAR | BEAT | TICK block next to TIMECODE when the project has music (the Music workspace already computes bars from the tempo map â€” reuse it), Share Tech Mono, studio accent.
5. Shot with drawer open + a clip selected (inspector shows Video/Audio/Speed tabs), recompose planning/reports/fidelity/video-advanced.png (app left, VideoEditor.png right), update the Video checklist in FIDELITY-GATE.md, typecheck, full npm test, build. `git add -f` planning files you change.

Lock / FX / Select / Trim: show only if the feature exists; otherwise MISSING + the task id that builds it (look in planning/queue and roadmap; if none exists, write "no task yet" and the manager will add one).

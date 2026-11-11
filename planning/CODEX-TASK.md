## STATE (updated 2026-11-10 by claude)
Last commit: (this commit) FIX-UIREVIEW-UX-timeline-track-groups-collapsible
Done: 1, 2, 3, 4 (all checkpoints)
Next action: none; review 3481a12b1b is queued.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Id: FIX-UIREVIEW-UX-timeline-track-groups-collapsible
Release: next private build
Lane: A
Size: small
Depends: UIREVIEW-UX-timeline-track-groups-collapsible
Owns: src/renderer/src/components/TimelineView.tsx, src/renderer/src/components/timelineViewPointerDown.ts, src/renderer/src/components/TrackGroupHeader.tsx, src/renderer/src/components/music/Arrangement.tsx, src/renderer/src/styles.css, src/shared/trackGroups.ts, test/trackGroups.test.ts, planning/app/checks/ux-track-groups.mjs, planning/reports/FIX-UIREVIEW-UX-timeline-track-groups-collapsible.md, planning/reports/UX-timeline-track-groups-collapsible
Must-not-touch: native/, planning/reports/fidelity/SIGNOFF.md, any baseline unless a manager-signed row

# Goal
Fix the medium findings in planning/reports/UIREVIEW-UX-timeline-track-groups-collapsible.md.

## Checkpoints
1. Video timeline group label: raise to a legible size/contrast using shared tokens (match Music header typography), larger chevron hit target, hover state, and keyboard access (focusable alternative or Ctrl K commands "Collapse/Expand all timeline groups" registered in src/shared/commands.ts, with tooltip mentioning Alt+click). Done when: label legible in Mirage + Light shots; command appears in Ctrl K; typecheck + test/trackGroups.test.ts pass.
2. Make the harness really collapse the Video group (drive via the new command or store, not DOM click) and re-shoot video-collapsed-mirage/light so they visibly differ from expanded. Done when: the two collapsed PNGs differ from the expanded ones, read both and list in report.
3. (Cheap, in scope) When a purpose group is the only group in a Music section, hide the redundant nested header row or merge it into the section header. Done when: Music expanded shot shows one header row; arrangementView tests pass.
4. Full `npm test` before last commit (CSS change rule).

## Required follow-up
Queue `3481a12b1b-UIREVIEW-UX-timeline-track-groups-collapsible-2.md` (Opus review, template planning/templates/UIREVIEW-TEMPLATE.md). Remaining low items go to queue-hold polish v5.

## Manager decisions
1. Grouping stays view-only; collapse state stays in mm.trackGroups.* localStorage.
2. One fix round only (review-loop cap).

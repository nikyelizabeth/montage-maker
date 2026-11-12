## STATE (updated 2026-11-12 by Claude)
Last commit: see git log (UIREVIEW-UX-clip-alternates-b)
Done: cp1 shots (7 themes), cp2 Alt+] playing check 7/7, cp3 gap recorded, cp4 fix task 3554ec1a + review 3554ec1b queued
Next action: none, task done (verdict FAIL, fix queued)
Failing: none
Files in progress (uncommitted): none of mine

Status: done
Model: opus
Id: UIREVIEW-UX-clip-alternates-b
Release: 1.6.11
Lane: A
Size: small
Depends: UX-clip-alternates-b
Owns: planning/reports/, docs/help/video/clip-alternates.md
Must-not-touch: native/

## Goal
Independent UI review of the clip-alternates stacked-edge badge (template planning/templates/UIREVIEW-TEMPLATE.md). Also does the harness work UX-clip-alternates-b left open.

## Checkpoints
1. Harness shot of a Video clip with 3 choices (stacked edge + `[nÃ¢â€“Â¤]` mark), spot-checked in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast). Done when: shots in planning/app/shots and a difference table in the report.
2. Harness check: Alt+] while the transport plays switches the picture on the next frame without stopping playback. Done when: one check passes.
3. Music piece cycling: model exists (cycleMusicAlternate) but no UI/command is wired; wire a command in the registry for Music Studio / Music Video, or record the gap. Done when: command appears in Ctrl K or the gap is in the report.
4. One fix round max (review-loop cap); the rest goes to queue-hold.

## Manager decisions already made
- Stacked edge is drawn in TimelineView.tsx (drawTimelineRowBlocks) with readableInk, up to 2 offset edges.

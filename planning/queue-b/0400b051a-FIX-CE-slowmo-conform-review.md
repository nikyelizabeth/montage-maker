# Task

Status: queued
Model: opus
Id: FIX-CE-slowmo-conform-review
Release: 1.6.17
Lane: B
Size: small
Depends: CE-slowmo-conform
Owns: src/renderer/src/components/ClipInspector.tsx, src/renderer/src/components/TimelineView.tsx, src/shared/commands.ts, planning/app/checks/ce-slowmo-conform.mjs, planning/app/shots/ce-slowmo-conform-*, docs/help/video/slow-motion-conform.md, docs/help/video/images, queue-b UIREVIEW file
Must-not-touch: native/, planning/reports/fidelity/SIGNOFF.md, baselines
Patent: none known

# Goal
Fix the findings of planning/reports/UIREVIEW-CE-slowmo-conform.md (review by Claude).

## Checkpoints
1. Shots: make the harness scroll/select so **Conform to project rate**, **Use real-time speed** and the timeline **Conform ...x** badge are VISIBLE in Mirage, Light and HC at 1366x768; assert visibility (bounding box inside viewport), not just DOM presence. Done when the three shots show both buttons and the badge.
2. Badge: confirm or add the timeline badge (TimelineView) with legible text in all themes.
3. Inspector layout: no horizontal scrollbar/clipped presets at 1366x768; show the Conform row prominently (top of Speed group) when source fps > project fps.
4. Register "Conform to project rate" and "Use real-time speed" in src/shared/commands.ts (one implementation shared with the buttons), searchable in Ctrl K.
5. Rename "Use real-time speed" to "Undo conform (1x)" (help page + harness updated); keyboard focus walk through the group.
6. Typecheck, speed/conform tests, ui-feature-inventory regen, then queue `0400b051b-UIREVIEW-FIX-CE-slowmo-conform-review.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md).

## Manager decisions
- Review cap: this is the one fix round; later differences go to queue-hold.

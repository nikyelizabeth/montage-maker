# Task

## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (FIX-TL-freeze-reverse-review)
Done: H1, M1, harness freeze shot, full npm test 7020/0 fail
Next action: none (task done; manager places UIREVIEW re-review)
Failing: none
Files in progress (uncommitted): none

Status: done
Id: FIX-TL-freeze-reverse-review
Release: 1.8.0
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: UIREVIEW-TL-freeze-reverse
Owns: src/renderer/src/components/TimelineView.tsx (clip badge drawing only) and its timeline draw helpers; ClipInspector.tsx (Speed group layout only); harness planning/app/checks for freeze/reverse/boomerang + shots
Must-not-touch: lane B help files; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; hardware settings

## Goal
Fix H1 and M1 in planning/reports/UIREVIEW-TL-freeze-reverse.md (one FIX round):
1. H1 (high): the Freeze / Boomerang / Rev speed badge must stay readable on the clip in every visual mode. Draw any non-empty speedBadge (that is not already a Conform chip) after thumbnails as an opaque readable chip, same pattern as drawTimelineRowConformBadges. Re-shoot boomerang-on with the badge readable on the selected clip.
2. M1 (medium): keep "Freeze for" + "Freeze frame at playhead" reachable together with Reverse/Boomerang at 1366x768 (reflow or default scroll). Extend the harness so an Advanced-mode freeze (or freeze + badge) shot exists at 1366 Mirage (+ Light or High contrast).
3. Lows only if cheap.
On-screen checks in the background or on desktop 2-4 only. Relevant tests mid-task; then run the full `npm test` once at the end (QA-1.8.0 ran before this fix) and it must pass.

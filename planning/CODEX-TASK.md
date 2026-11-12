## STATE (updated 2026-11-12 by claude-opus)
Last commit: 332a7403 UIREVIEW-UX-shared-curve-editor-b verdict FAIL (fix commit follows: see git log FIX-UX-shared-curve-editor-b-review)
Done: cp1, cp2, cp3, cp4, cp5, cp6
Next action: none (task done; re-review 3554eb1b queued)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UX-shared-curve-editor-b-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-UX-shared-curve-editor-b
Owns: src/renderer (KeyframeLane, music/Arrangement automation lane, ui), src/shared/music/automationLane.ts, src/shared/montage/keyClipboard.ts, src/main (only what this needs), test/, docs/help
Must-not-touch: native/ audio callback code, planning/reports/fidelity/SIGNOFF.md, baselines

## Goal
Fix the differences found by planning/reports/UIREVIEW-UX-shared-curve-editor-b.md in the shared curve lane (src/renderer/src/components/curve/CurveLane.tsx and the Music Studio arrangement automation lanes). Keep the lane's existing look and all behaviour (drag, box select, easing menu, Delete, Ctrl+A/C/V, double-click add, one undo step).

## Checkpoints
1. Edge clipping (review #1, #2, medium): points at the value limits (pan +1/âˆ’1, volume max/min) and points at time 0 must show the whole diamond and keep their full hit area. Inset the value mapping vertically by half a diamond (7 px) in automation rows, and let a diamond at x=0 overflow the lane's left edge (or pad the track) without shifting time mapping relative to the ruler. Done when: re-shot music lanes show full diamonds at pan +1, pan âˆ’1/time 0 and volume time 0 in all 7 themes; harness drag on the time-0 point and the pan +1 point works.
2. Stray text selection (review #3, medium): double-click / right-click / box-select in a lane must not leave a browser text selection in neighbouring track headers. Prevent default word selection on lane pointer-down with detail > 1 (or `user-select: none` on the lane + header area via existing tokens/classes). Done when: after the check's gestures, `window.getSelection().toString()` is empty (add it as a harness assertion) and no blue selection is visible in the shots.
3. Discoverability (usability, low, cheap): add a tooltip (`title`) on the editable lane track: "Double-click to add a point" (only when the lane supports add). Tooltip only, no hint line (owner rule 2026-11-08). Diamond tooltip shows the unit (dB for volume, L/R or % for pan) where the row knows it. Done when: harness reads the title attribute.
4. Evidence (low): re-run planning/app/checks/ux-curve-lane.mjs; add one music shot at 1366x768 (mirage) and a shot with a selected, unclipped music point so the selected state is visible; confirm studio/hardware skins actually apply (note in the report if they genuinely share these surfaces with mirage). Read the new shots AND the previous ones yourself and compare.
5. Run `npm run typecheck`, the curve/keyframe/automation tests (keyframes, automationOps, automationClipboard, keyClipboard), and full `npm test` before the last commit (CSS change rule). Update help if wording changed. Report planning/reports/FIX-UX-shared-curve-editor-b-review.md with a difference table (item | before | after | fixed/MISSING-with-reason).
6. Queue the re-review `planning/queue/3554eb1b-UIREVIEW-UX-shared-curve-editor-b-fix.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md). Review-loop cap: this is the ONE fix round; anything still open after 3554eb1b goes to queue-hold.

## Not in scope (low, leave unless trivial)
- Line colour difference between video (grey) and music (accent) lanes; using track colour for automation.
- Volume curve vertical resolution at M height.
- Lane header row with point count for music lanes.

## Manager decisions (reviewer)
- Keep the existing lane look; fixes are clipping, selection hygiene and a tooltip, not a restyle.
- Tooltip, never an on-screen hint line.

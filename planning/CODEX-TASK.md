## STATE (updated 2026-11-12 by claude-opus)
Last commit: b96367e1 (fix under review); this task's report commit follows
Done: cp1, cp2, cp3, cp4
Next action: none. Verdict PASS; low items held in planning/queue-hold/3554eb1c-POLISH-UX-shared-curve-editor-b.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-shared-curve-editor-b-fix
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-UX-shared-curve-editor-b-review
Owns: planning/reports/UIREVIEW-UX-shared-curve-editor-b-fix.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: the shared curve lane â€” (a) Video Studio keyframe lane under the Timeline, (b) Music Studio arrangement automation lanes (Volume, Pan). This re-reviews the ONE fix round for planning/reports/UIREVIEW-UX-shared-curve-editor-b.md.
Reference: no board; judged against the existing keyframe-lane look (manager decision "keep the lane's existing look"), the first review's items #1â€“#3 (medium) and the cheap low items folded into the fix (lane tooltip, units in diamond tooltips, selected-state evidence, 1366x768 shot, studio/hardware skin note).
Evidence: planning/reports/FIX-UX-shared-curve-editor-b-review.md, planning/app/shots/ux-curve-lane-{video,music}-<theme>-1440x900.png (7 themes), planning/app/shots/ux-curve-lane-music-mirage-1366x768.png, planning/app/shots/ux-curve-lane-results.json. If a needed shot is missing, re-run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-curve-lane.mjs` (run `npm run build` first if the built app is older than the fix commit).

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): also report in a second table: duplicate controls; look-alike controls with different behaviour; unclear labels/tooltips; small-window (1366x768) usability; keyboard/focus. Tooltip, never an on-screen hint line (owner 2026-11-08).

## Checkpoints
1. Read EVERY music and video shot yourself (Read the images; do not rely on the builder's report). Confirm in all 7 themes: whole diamonds at pan +1, pan âˆ’1/time 0 and volume time 0; no blue text selection in the track headers; the selected music point is visible. Done when: each shot is listed as read in the report.
2. Judge the builder's decision on time 0: the diamond glyph of a point within 7 px of the lane start is nudged inside the lane (at most half its width) while the curve line, the time mapping, drag and box select keep the exact time (the sticky track header covers anything overflowing left). Say whether that reads correctly against the ruler. Done when: the report has a line on it.
3. Write planning/reports/UIREVIEW-UX-shared-curve-editor-b-fix.md: verdict PASS or FAIL, difference table (element | expected | app | difference | severity), usability table.
4. Review-loop cap (manager 2026-11-10 04:20): this is the second review of this screen. Do NOT queue another fix task in planning/queue: anything still open (any severity) goes to ONE file in planning/queue-hold/ named `3554eb1c-POLISH-UX-shared-curve-editor-b.md` with full headers. Then set Status: done.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (from the fixer, FIX-UX-shared-curve-editor-b-review)
- Value inset 7 px (half a diamond) for automation rows, smaller in lanes under 28 px (quarter of the height); y<->value round trip unchanged.
- Time-0 glyph nudge instead of padding the whole arrangement (padding would shift every lane, the ruler, the playhead and all drag math).
- Text selection: `user-select: none` on .kf-track plus preventDefault of mousedown on the lane (not on diamond single clicks, which keep their focus).
- Not in scope, left as is: line colour (accent vs grey), track colour for automation, volume vertical resolution at M height, lane header row with point count.

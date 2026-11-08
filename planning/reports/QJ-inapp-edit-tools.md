Task: QJ-inapp-edit-tools · Result: partial

Changes:
- planning/app/checks/163-qj-run.mjs (gitignored): one script for all checks below. No app code changed.

Commits: none (no code change)

Checks: no code changed, so typecheck/tests not re-run. npm run build OK (same tree as 1.6.3).

Agent findings: none consulted.

Deviations / open questions:
- Snapping by drag NOT verified: the script found no `.tl-clip` elements, and the timeline lane was collapsed at the 5120x1440 test window, so no drag was driven. The Snap checkbox is present in the timeline toolbar (screenshot 08). Left for manual check.
- "Attributes copied" note: NOT missing. It renders as a role=status pill in the timeline toolbar. CSS upper-cases it, so `innerText` returns "ATTRIBUTES COPIED. ..." and QI's case-sensitive search failed. Script issue, not an app bug. Copying a clip with no settings correctly shows "This clip has no settings of its own to copy."
- No critical/high issue found.
- Screenshots were taken at the instance's default window (5120x1440), not 1280x720/1920x1080; UI-layout checks were out of scope here.

In-app checks (all with Advanced mode + __mmSel):
- PASS frame trim: Left = exactly 1 frame, Shift+Left = 10 more, undo restores (163-qj-01-trimmed.png)
- PASS blade across all panels at 2s splits all 4 panels (163-qj-02-blade-all.png)
- PASS Trim > Select all to the right of the playhead selects 4 clips (163-qj-03-select-right.png)
- PASS ripple delete (Shift+Delete) closes the gap in its panel; undo restores (163-qj-04-ripple.png)
- PASS keyframe lane shows keyframes for the selected clip (163-qj-06-kf-lane.png)
- PASS keyframe.move and easing change applied through ops; one undo each reverts (163-qj-07-kf-ease.png). Through ops, not by dragging the diamond.
- PASS (by DOM + screenshot) Attributes copied note visible (163-qj-08-attr-note.png)
- NOT RUN/inconclusive: snapping by drag, blade tool by mouse.

Manual checks needed:
- Drag a clip edge near the playhead/another clip edge with Snap on and off; confirm it snaps.
- Drag a keyframe diamond in the lane and change easing in the UI (ops path verified, mouse path not).

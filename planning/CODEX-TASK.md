## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) UIREVIEW-R14-modulation-video-c report + fix task
Done: cp1, cp2, cp3 — verdict FAIL (1 medium, 5 low); fix task planning/queue/0200a4bb1a-FIX-R14-modulation-video-c-review.md
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none (dirty planning/app/shots/* etc. from other sessions are not this task's)

# Task

Status: done
Output: (this commit)
Model: opus
Agents: claude-opus
Id: UIREVIEW-R14-modulation-video-c
Release: 1.6.16
Lane: A
Size: small
Depends: R14-modulation-video-c
Owns: planning/reports/UIREVIEW-R14-modulation-video-c.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline
Placed-from: R14-modulation-video-c (claude-opus, UI reviewer step per CURRENT-RULES)

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: the Music Video studio's Modulation dialog, "Modulate picture" group with the new **Apply to** picker (Picture, then the timeline lanes by their timeline names), lane rows that now play (no single-layer notice), and the Preview moving a lane.
There is no board for this dialog: judge against the EP-2 Modulation dialog as it is, docs/spec/ux-guidelines.md and the previous review planning/reports/UIREVIEW-R14-modulation-video-b.md.
Evidence: planning/app/shots/r14-modulation-video-*-1366x768.png and -1440x900.png (7 themes x 100/150 %, state shots, ctrlk shots) and the Preview canvas pair r14-modulation-video-lane-frameA/-frameB (with lane setting) vs -control-frameA/-frameB (without), listed in planning/reports/R14-modulation-video-c.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r14-modulation-video.mjs <size>` (after `npm run build`).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond the look, judge and report in a second table: duplicate controls; look-alike controls with different behaviour; priority tier (is "Apply to" a reasonable secondary control, does it crowd the card); unclear labels ("Apply to", lane names Main / B-roll vs "Lane 1"); next step obvious (does a person understand that Apply to is chosen before Add); 1366x768 usability; keyboard/focus order (Apply to before Add). High/medium usability findings go in the fix task like visual ones.

## Checkpoints
1. Read the app shots yourself (mirage/light/hc at 100 and 150 %, both sizes; the lane/control Preview pairs) and the builder report. Check the standing owner rules in planning/CURRENT-RULES.md that apply ("Music Video" naming, honest UI: no control that does nothing, tokens/typography, help text out of the way).
2. Write planning/reports/UIREVIEW-R14-modulation-video-c.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity (high = clearly visible / wrong layout or missing element; medium = noticeable styling or usability; low = pixel-level).
3. If any high or medium difference: write ONE fix task `planning/queue/0200a4bb1a-FIX-R14-modulation-video-c-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent task R14-modulation-video-c, Depends: UIREVIEW-R14-modulation-video-c) listing every difference, the done-when (re-shoot + Read both images + compare). Review-loop cap (manager 2026-11-10 04:20): no second review round is queued; further differences go to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (made by claude-opus in R14-modulation-video-c)
- Lane targets are ScenePanel ids p1, p2, ... shown by their timeline names (Main, B-roll, B-roll 2, ...), same as the rows; "Apply to" sits between the rows and "Add" and defaults to Picture.
- A lane moves inside its own cell (position = fraction of the cell), over the scene colour; edges, panel background and opacity stay in place.
- Preview combine rule with clip keyframes: position adds, scale and opacity multiply, rotation adds (export moves the keyed cell; documented limit).

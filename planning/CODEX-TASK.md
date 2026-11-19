## STATE (updated 2026-11-19 by claude-opus)
Last commit: (this commit) UIREVIEW-R14-fit-to-length-ui: FAIL 3 medium, 6 low
Done: cp1 (all 24 shots read), cp2 (report), cp3 (fix task queue/0200a6b1a)
Next action: none; task done. Manager writes the SIGNOFF after 0200a6b1a.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R14-fit-to-length-ui
Release: 1.6.16
Lane: A
Size: small
Depends: R14-fit-to-length-ui
Overlap-ok: yes (manager 22:45)
Owns: planning/reports/UIREVIEW-R14-fit-to-length-ui.md, planning/reports/fidelity (review images only), planning/app/checks/claude-fit-to-length.mjs (extra review shots only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline, stable checkout/data

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently (template planning/templates/UIREVIEW-TEMPLATE.md). Screens: the "Fit to length" dialog opened from a Music Studio audio clip (context menu + Ctrl K) and "Fit music to videoâ€¦" from the Quick montage soundtrack: target input / video length, Find variations, the variation list (label, length, ending), seam nudge buttons, "Keep this part" pin strip, Play/preview, Apply, Cancel, busy and error states, disabled entry with its reason.
Target: no board. Judge against docs/spec/ux-guidelines.md, the neighbouring dialogs (Detect tempo / Key & chords panel, crossfade editor), the "help text stays out of the way" rule, and PATENT-CHECKLIST.md section E (name "Fit to length"; NO edge-drag of the clip end to set the target; NO segment/timbre/harmony sliders â€” any of these is a HIGH finding).
Evidence: the builder's shots in planning/app/shots/fit-to-length-*.png and report planning/reports/R14-fit-to-length-ui.md; re-run `planning/app/checks/claude-fit-to-length.mjs` (after `npm run build`) for any theme/scale the builder did not shoot.

## Checkpoints
1. Read EVERY app shot yourself (Read the images). Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, honest UI: no control that does nothing, tokens/typography, all-themes gate, no explanation paragraphs, taskbar-safe).
2. Write planning/reports/UIREVIEW-R14-fit-to-length-ui.md: verdict PASS or FAIL, a difference table (element | expected | app | difference | severity high/medium/low) and a UX table (discoverability, label clarity, priority tier, keyboard/focus order, preview/cancel leaves the project unchanged, one undo, every theme readable).
3. If any high or medium finding: write ONE fix task `planning/queue/0200a6b1a-FIX-R14-fit-to-length-ui-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: the dialog/component files of R14-fit-to-length-ui + its test + help page/images + the harness check + planning/reports/FIX-R14-fit-to-length-ui-review.md; Depends: UIREVIEW-R14-fit-to-length-ui) listing every finding with a done-when (re-shoot + Read the images + compare); per the review-loop cap no second UIREVIEW follows. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).


## Runner 2026-11-18T18:16:05: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


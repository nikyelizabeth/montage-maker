## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) UIREVIEW-R14-modulation-video-b FAIL report + fix task
Done: cp1 (30 shots read), cp2 (report), cp3 (fix task 0200a4b1a queued)
Next action: none — task done; manager signs off after 0200a4b1a lands.
Failing: none (review only, no commands needed)
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R14-modulation-video-b
Release: 1.6.16
Lane: A
Size: small
Depends: R14-modulation-video-b
Overlap-ok: yes (manager 18:24: 1.6.16)
Owns: planning/reports/UIREVIEW-R14-modulation-video-b.md, planning/reports/fidelity (review images only), planning/app/checks/r14-modulation-video.mjs (extra review shots only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline, stable checkout/data

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently (template planning/templates/UIREVIEW-TEMPLATE.md). Screen: "Modulate picture" (Labs) in the Modulation dialog / clip inspector: binding list (modulator, layer, property, depth, min/max), notices, Ctrl K entry, preview reacting to the music.
Target: no board. Judge against docs/spec/ux-guidelines.md, the neighbouring EP-2 Modulation dialog, and the "help text stays out of the way" rule.
Evidence: builder shots planning/app/shots/r14-modulation-video-*.png and planning/reports/R14-modulation-video-b.md; re-run planning/app/checks/r14-modulation-video.mjs (after `npm run build`) for any theme/scale the builder did not shoot.

## Checkpoints
1. Read EVERY app shot yourself. Check the standing owner rules in planning/CURRENT-RULES.md (menu row, honest UI, tokens/typography, all-themes gate, no explanation paragraphs, taskbar-safe).
2. Write planning/reports/UIREVIEW-R14-modulation-video-b.md: verdict PASS or FAIL, difference table (element | expected | app | difference | severity) and UX table (discoverability, label clarity, priority tier, keyboard/focus order, one undo, every theme readable).
3. If any high or medium finding: write ONE fix task `planning/queue/4001b1a-FIX-R14-modulation-video-b-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Depends: UIREVIEW-R14-modulation-video-b) with a done-when per finding; per the review-loop cap no second UIREVIEW follows. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

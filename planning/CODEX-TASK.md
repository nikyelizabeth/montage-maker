## STATE (updated 2026-11-20 by claude-opus)
Last commit: f9eb32f1c UIREVIEW-R12b-dither-src: FAIL (2 medium), fix task 3711c1a queued (Claude); fix landed via lane B (85a22b921, 7784507b8)
Done: cp1, cp2, cp3 (original run); re-promotion check: fix verified in source + post-fix shots, verdict PASS after fix
Next action: none (task done; manager writes SIGNOFF)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-dither-src
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-dither-src
Owns: planning/reports/UIREVIEW-R12b-dither-src.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline
Patent: none known

# Goal
UI reviewer. You did NOT build this change; review it strictly and independently. Screen: File > Export > Mix as audio fileâ€¦, Advanced view, Audio group. R12b added two selects: **Sample rate** (project rate or 44.1/48/88.2/96/176.4/192 kHz; MP3 rates above 48 kHz disabled) and **Channels** (Stereo / Mono), and removed the old "Sample rate: 48 kHz (project)" hint line (the "?" popover now stands alone under Channels).
Target: there is no board for this dialog's Advanced audio group; judge against the existing export window (planning/designs/concept/ export boards if any match, otherwise consistency with the surrounding controls) and docs/spec/ux-guidelines.md.
Evidence: planning/app/shots/r12b-dither-src-mirage-1366x768.png, r12b-dither-src-light-1366x768.png and planning/reports/R12b-dither-src.md. Re-shoot or add themes/sizes with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-dither-src.mjs` (all-themes rule: check every theme you can switch with data-skin, 1440x900 and 1366x768).

UX check (owner philosophy 2026-11-08): duplicate controls; unclear labels; the lone "?" button placement; priority tier (rate/channels are Secondary, inside Advanced); small-window (1366x768) usability; keyboard/focus; the footer summary agrees with the choices; Normal view goals are unaffected (a converted rate/mono reads as Custom).

## Checkpoints
1. Read EVERY app shot yourself (Read the images). Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, help text out of the way, tokens/typography, all themes). Done when every shot is listed in the report as read.
2. Write planning/reports/UIREVIEW-R12b-dither-src.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity (high/medium/low). Done when the report exists with the table.
3. If any high or medium difference: write ONE fix task `planning/queue/3711c1a-FIX-R12b-dither-src-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/components/music/RenderMixDialog.tsx + the parent's Owns, Depends: UIREVIEW-R12b-dither-src) listing every difference, the done-when (re-shoot + Read both images + compare). Review-loop cap: no second UIREVIEW after the fix unless a real (blocking/major) defect remains. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made by the builder, R12b-dither-src)
- Conversion happens on the control side (src/main/exportResample.ts), not in the audio service; dither is the last step. Not a review subject for this UI task.
- Goal picks reset rate/mono to project/stereo, so Normal goals never silently change rate.

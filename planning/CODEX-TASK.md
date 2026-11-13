## STATE (updated 2026-11-13 by claude-opus)
Last commit: e62ddbda (review commit follows: UIREVIEW-MX2j-solo-mode PASS)
Done: cp1, cp2, cp3 (verdict PASS, no fix task)
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-MX2j-solo-mode
Release: 1.6.11
Lane: A
Size: small
Depends: MX2j-afl-pfl-solo-playback-wiring
Owns: planning/reports/UIREVIEW-MX2j-solo-mode.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screen: Music Studio > Tools > Monitoring panel, Speakers box, new **Solo mode** control (In place / AFL / PFL) and Ctrl K "Solo mode: In place / AFL / PFL".
Targets: no board shows a monitoring section; nearest is planning/designs/concept/MixerV2.png. Judge on consistency with the rest of the panel (Speakers Main/Alt, Cue mix selector) and usability.
Evidence: planning/app/shots/mx2j-monitor-solo-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, mx2i-monitor-mirage-1440x900.png, mx2i-monitor-mirage-1366x768@150.png, and planning/reports/MX2j-afl-pfl-solo-playback-wiring.md. Re-shoot if needed with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mx2i-monitor-panel.mjs`.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike buttons with different behaviour; priority tier; unclear labels/tooltips (are "AFL"/"PFL" understandable with their tooltips?); Ctrl K access; 1366x768 usability; keyboard/focus; every theme readable.

## Checkpoints
1. Read every app shot listed (all 7 themes) and MixerV2.png yourself; check standing owner rules in planning/CURRENT-RULES.md (menu row, help text behind "?"/tooltips, tokens).
   Done when: the report lists each image read.
2. Write planning/reports/UIREVIEW-MX2j-solo-mode.md: verdict PASS or FAIL, then a table element | expected | app | difference | severity, plus the UX table.
   Done when: report committed (git add -f).
3. If any high or medium finding: write ONE fix task `planning/queue/3586b4ea1a-FIX-MX2j-solo-mode-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from MX2j's MonitorPanel/musicMonitor/styles monitor rules/help/check script, Depends: UIREVIEW-MX2j-solo-mode) listing every difference with its done-when (re-shoot + Read images + compare). Review-loop cap: no further UIREVIEW after that fix (leftovers go to queue-hold). Then set Status: done.
   Done when: fix file exists or verdict PASS; Status: done.
Never change product code in this task.

## Manager decisions already made (Claude decisions, MX2j)
- Exports never follow AFL/PFL; they keep the in-place solo rule.
- The solo bus goes to the main monitor bus only; Solo mode therefore lives in the Speakers box.
- No default keyboard shortcut for monitoring commands (Ctrl K only).
- Monitor settings (incl. solo mode) are per window session, not saved in the project.
- `soloExclusive` has no UI yet (no fake control).

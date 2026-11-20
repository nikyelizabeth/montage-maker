## STATE (updated 2026-11-19 by claude-opus)
Last commit: 2bbecedb2 UIREVIEW-MX2i-monitoring-panel: stale re-promotion closed, already done 2026-11-13 (0d53648c5; fix e8d47a22a; leftovers 3586b4e1b in queue-hold); STATE and Status done (claude-opus)
Done: stale re-promotion closed. UIREVIEW-MX2j-solo-mode was finished 2026-11-13 in 395075e06 (report planning/reports/UIREVIEW-MX2j-solo-mode.md: PASS, 0 high/0 medium/5 low; 7 themes + 1440x900 + 150% read; no fix task needed). Checkpoints 1-3 are covered by that commit.
Next action: none; runner picks the next queue file. Manager: delete planning/queue/3586b4ea-MX2j-afl-pfl-solo-playback-wiring.md (parent task already done 2026-11-13, 7d2cff72 + 0743b618 + 4f4f5e70; it will otherwise be re-promoted stale).
Failing: none (no code changed; no tests run for this closure)
Files in progress (uncommitted): none of mine. Pre-existing dirty paths (CODEX-LOG.md, planning/app/checks/*, planning/app/shots/*, deleted ALERT-A-stray-renderer-music-folder.md, etc.) left uncommitted.

# Task

Status: done
Output: already done 2026-11-13 (395075e06)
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

## Closure note (claude-opus, 2026-11-19)
Stale re-promotion of an already finished task (same pattern as 2bbecedb2, 64b194bed, 88395ba4b). Report planning/reports/UIREVIEW-MX2j-solo-mode.md committed in 395075e06 (PASS, 5 low findings, no fix task). Not re-reviewed. No code changed, no new queue file. Manager: delete planning/queue/3586b4ea-MX2j-afl-pfl-solo-playback-wiring.md (stale, already done). CODEX-LOG.md is dirty from before this session, so the log line is not committed here: `2026-11-19 | UIREVIEW-MX2j-solo-mode | Agent: claude-opus | (this commit) | done | stale re-promotion closed; already done 2026-11-13 (395075e06, PASS)`.

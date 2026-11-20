## STATE (updated 2026-11-19 by claude-opus)
Last commit: eef07a7af UIREVIEW-MX2j-solo-mode: stale re-promotion closed, already done 2026-11-13 (395075e06, PASS); STATE and Status done (claude-opus)
Done: stale re-promotion closed. UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui was finished in 32ee25ef4 (report planning/reports/UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui.md: FAIL, 0 high/2 medium/5 low, 14 shots read; fix task 3587cb1a). Fix round done in 432c32167 (FIX-ST6c-review); re-review 41ce6d84a (UIREVIEW-ST6c-fix: PASS, 0 high/0 medium/5 low; polish to queue-hold/3587cb1c). Checkpoints 1-4 are covered by those commits.
Next action: none; runner picks the next queue file. Manager: delete stale planning/queue/3587cb-ST6c-timecode-sync-app-wiring-and-ui.md (done cf40b6466, follow-up ST6c2), 3587cb1a-FIX-ST6c-review.md (done 432c32167), 3587cb1b-UIREVIEW-ST6c-fix.md (done 41ce6d84a), 3587cc-ST6c2-mtc-leader-native-send-and-drift-run.md (done 8367389df), 3587cc1-UIREVIEW-ST6c2.md (done d84971f63); they will otherwise be re-promoted stale.
Failing: none (no code changed; no tests run for this closure)
Files in progress (uncommitted): none of mine. Pre-existing dirty paths (CODEX-LOG.md, planning/app/checks/*, planning/app/shots/*, deleted planning/queue/* entries, deleted ALERT-A-stray-renderer-music-folder.md, etc.) left uncommitted.

# Task

Status: done
Output: already done (32ee25ef4; fix 432c32167; re-review 41ce6d84a PASS)
Model: opus
Agents: claude-opus
Id: UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui
Release: 1.6.11
Lane: A
Size: small
Depends: ST6c-timecode-sync-app-wiring-and-ui
Owns: planning/reports/UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Settings > Audio > Sync (timecode source, LTC reader/leader, chase settings, status line, Test loopback).
Target: planning/designs/concept/SettingsV2.png (settings layout). Evidence: the shots listed in planning/reports/ST6c-timecode-sync-app-wiring-and-ui.md (every theme: mirage, studio, hardware, light, gray, pink, hc; 1366x768 + 1440x900). Take missing shots with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>`.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike buttons; priority tier (sync is Rare: settings + Ctrl K); unclear labels (e.g. "varispeed" must say video player only; the audio engine has no varispeed); Ctrl K access for the two commands; honest UI (no control that does nothing); one Sync section only (MIDI clock/MTC + LTC, not two); 1366x768 usability; keyboard/focus; all themes readable.

## Checkpoints
1. Read the board PNG and EVERY app shot yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, help text behind "?", tokens, all-themes gate).
2. Write planning/reports/UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui.md: verdict PASS or FAIL, table element | board | app | difference | severity, MISSING items with reasons, and a usability table.
3. Any high/medium: write ONE fix task `planning/queue/3587cb1a-FIX-ST6c-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns from the parent, Depends: UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui) with each difference, done-when (re-shoot + Read both images + compare) and the line that review `3587cb1b-UIREVIEW-ST6c-fix` follows it. Review-loop cap: one review + one fix round. Then Status: done.
4. PASS: Status: done. The manager writes SIGNOFF.
Never change product code in this task. Commit the report (git add -f).

## Closure note (claude-opus, 2026-11-19)
Stale re-promotion of an already finished task (same pattern as eef07a7af, 2bbecedb2, 64b194bed, 88395ba4b). Report committed in 32ee25ef4 (FAIL, 2 medium); fix 432c32167; re-review 41ce6d84a PASS. Not re-reviewed (review-loop cap: one review + one fix round already used). No code changed, no new queue file. Manager: delete the stale 3587cb/cb1a/cb1b/cc/cc1 queue files listed in STATE. CODEX-LOG.md is dirty from before this session, so the log line is not committed here: `2026-11-19 | UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui | Agent: claude-opus | (this commit) | done | stale re-promotion closed; already done (32ee25ef4; fix 432c32167; re-review 41ce6d84a PASS)`.

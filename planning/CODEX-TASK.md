# Task

Status: done
Model: opus
Id: UIREVIEW-REACH-19-plugin-manager-two-pane
Release: reachable sweep (next dev build)
Lane: A
Size: small
Depends: REACH-19-mixer-plugin-manager-two-pane-remainder
Owns: planning/reports/UIREVIEW-REACH-19-plugin-manager-two-pane.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Music **Plugins** dialog (Plugin Browser / plug-in manager).
Targets: planning/designs/concept/PluginsV1.png (two-pane list + scan/folders/details).
Evidence: planning/app/shots/reach-19-plugin-manager-two-pane-{mirage,light,hc}-1366x768.png and planning/reports/REACH-19-mixer-plugin-manager-two-pane-remainder.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/reach-19-plugin-manager-two-pane.mjs`.

Builder Codex decisions (do not fail for these if reason holds): Favourites filter, Latency column, force **Re-scan all**, and CLAP rows stay dark (need IPC / host latency / CLAP scanner â€” Must-not-touch INTENTIONAL). **Scan new only** is the LIVE scan. Close footer (not Done) kept so existing harnesses keep working.

UX check (owner philosophy): duplicate controls; look-alike buttons; priority tier; labels; command registry/Ctrl K; clutter; 1366x768; keyboard/focus. High/medium â†’ one fix task then a new review.

## Checkpoints
1. Read PluginsV1.png and EVERY app shot yourself (Read the images). Check CURRENT-RULES standing UI rules.
2. Write planning/reports/UIREVIEW-REACH-19-plugin-manager-two-pane.md: verdict PASS or FAIL; difference table; MISSING-with-reason separate.
3. If any high/medium: write ONE fix `planning/queue-b/3614b191a-FIX-REACH-19-plugin-manager-two-pane-review.md` (Status: ready) and require a follow-up review `3614b191b-UIREVIEW-...`. Then Status: done.
4. If PASS: Status: done. Manager SIGNOFF.
Never change product code. Commit the report (`git add -f`).


## Moved from lane B (2026-11-15T12:04:34)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.


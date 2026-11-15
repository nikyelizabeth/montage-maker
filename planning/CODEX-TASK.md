Status: done
Model: opus
Id: UIREVIEW-REACH-19-plugin-manager-two-pane
Release: reachable sweep (next dev build)
Lane: A
Size: small
Depends: FIX-REACH-19-plugin-manager-two-pane-review
Owns: planning/reports/UIREVIEW-REACH-19-plugin-manager-two-pane.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently after FIX-REACH-19.
Screen: Plugins two-pane manager (Tools â€º Pluginsâ€¦).
Targets: planning/designs/concept/PluginsV1.png (if present) / board intent from prior UIREVIEW.
Evidence: planning/app/shots/reach-19-plugin-manager-two-pane-{mirage,light,hc}-1366x768.png and planning/reports/FIX-REACH-19-plugin-manager-two-pane-review.md. Shots must show a populated list (â‰¥8 rows), Problems count, selected quarantined details with Retry scan, and single-line folder paths.

UX check (owner philosophy): duplicate controls; look-alike disabled primary; priority tier (Run plugins Advanced); Ctrl K / Tools access; 1366x768; keyboard/focus. Builder deviations Flexible-tier OK with reason.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself (Read the images). Check CURRENT-RULES that apply (menu row; honest UI; themes readable).
2. Write planning/reports/UIREVIEW-REACH-19-plugin-manager-two-pane.md: verdict PASS or FAIL, difference table (element | board | app | severity), MISSING-with-reason separate.
3. If any high or medium difference: write ONE fix task `planning/queue-b/3614b191c-FIX-REACH-19-plugin-manager-two-pane-review.md` (Status: ready, Model: sonnet, Agents: cursor,claude, Lane: B, Owns copied from FIX parent, Depends: this Id) listing differences + done-when, and that a new review `3614b191d-UIREVIEW-...` must follow. Then set Status: done.
4. If PASS: set Status: done. Manager writes SIGNOFF.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions
Re-scan all / Favourites / Latency / CLAP stay dark (3614b192). Close footer kept. Music Video studio host for harness is acceptable while Music studio blanks (React #185) â€” do not FAIL for that host choice.


## Moved from lane B (2026-11-15T13:19:04)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.


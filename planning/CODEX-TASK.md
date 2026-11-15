# Task

Status: done
Model: opus
Id: UIREVIEW-REACH-08-browser-captures-panel
Release: reachable sweep (next dev build)
Lane: A
Size: small
Depends: REACH-08-browser-captures-panel
Owns: planning/reports/UIREVIEW-REACH-08-browser-captures-panel.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only if FAIL)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Browser Captures box (own panel, not a Downloads|Captures|Bookmarks strip).
Targets: planning/designs/concept/BrowserV5.png (Captures tab / side region intent â€” board shows a strip; app uses own box per owner box rule).
Evidence: planning/app/shots/reach-08-browser-captures-mirage-1366x768.png, reach-08-browser-captures-light-1366x768.png, reach-08-browser-captures-hardware-1366x768.png, reach-08-browser-captures-hc-1366x768.png; builder report planning/reports/REACH-08-browser-captures-panel.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/reach-08-browser-captures.mjs`.

UX check (owner philosophy 2026-11-08): beyond matching the board, also judge usability (duplicate controls, wrong tier, unclear icons, 1366x768 wrap, keyboard/focus). Builder deviations OK only if Flexible-tier and recorded; Protected-tier deviation = high.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself (Read the images). Check CURRENT-RULES help-text rule (no always-visible explanation paragraphs).
2. Write planning/reports/UIREVIEW-REACH-08-browser-captures-panel.md: verdict PASS or FAIL; table element | board | app | difference | severity. List MISSING with stated reason (Save to Library chrome = REACH-09; Send-to-project = REACH-10; page-still save not in this task).
3. If any high or medium difference: write ONE fix task `planning/queue-b/3614b081a-FIX-REACH-08-browser-captures-review.md` (Status: queued, Model: sonnet, Agents: claude,cursor, Lane: B, Owns from REACH-08, Depends: this review). Per review-loop cap, do **not** queue a further UIREVIEW after that fix â€” remaining polish goes to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions
- Captures is an own box listing Library browser-download provenance (same filter as Library Captures (Browser)); no new IPC; no Downloads|Captures|Bookmarks strip.
- Page screenshot capture / Research board pins stay dark (not REACH-08).


## Moved from lane B (2026-11-15T07:45:21)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.


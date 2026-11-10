## STATE (updated 2026-11-10 (re-check 9) by claude-opus)
Last commit: 558582a1 UIREVIEW-ux-audit-fix-batch (3490a-3490g): re-check 8, waiting on 3490e1a fix + 3490a integration; STATE, log (claude-opus)
Re-check 9 (develop HEAD 558582a1): nothing new. queue/3490e1a-FIX-UX-music-commands-studio-scope-review.md and queue/3490a-FIX-integration-header-superset-2.md are both still queued; no commits since re-check 8 except this task's own. Ninth idle session: MANAGER, move this task to queue-hold now.
Re-check 8 (develop HEAD 2aa53400): progress but Depends still not met. 3490f1 (UIREVIEW-UX-undo-in-studio-bars) PASS fb31b6fe; header/undo hunks ported fb5a9e70. NOT met: 3490e1 (UIREVIEW-UX-music-commands-studio-scope) FAILED 3eac1754, its fix queue/3490e1a still queued and re-review 3490e1b waiting twice; queue/3490a-FIX-integration-header-superset-2 still queued (lane B merge not complete); 2dca772f / e3426f50 merge-base --is-ancestor develop exit 1. Eighth idle session: MANAGER, park this in queue-hold until 3490e1a+3490e1b and 3490a-FIX-integration land.
Done: none (Depends not met)
Next action: Re-run this review once 3490e1a fix + 3490e1b re-review are done and queue/3490a-FIX-integration-header-superset-2 has landed (lane B 3490a-g merged into develop).
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: UIREVIEW-ux-audit-fix-batch (3490a-3490g)
Release: 1.6.9
Lane: A
Size: small
Depends: 3490e1, 3490f1 (UIREVIEWs of 3490e/3490f) and the lane B merge of 3490c-3490g into develop (manager 2026-11-10 07:55: do not activate before; Opus was looping "still waiting")
Owns: planning/reports/UIREVIEW-ux-audit-fix-batch (3490a-3490g).md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: every screen touched by the UX-audit fix batch 3490aâ€“3490g (Music Video bar at 1366, one transport and one edit toolbar per studio, Music add-audio + menus, command scoping, Undo/Redo placement, Library first run). Check each fix against its audit finding (planning/reports/ux/UX-AUDIT-2026-11.md) AND that nothing else regressed.
Targets: the audit findings F2â€“F9, F13 and their evidence shots; boards VideoEditorV3.png, MainV3.png, LibraryV*.png for intent.
Evidence: planning/reports/fidelity/music-arrange.png, music-mix.png and the shots listed in planning/reports/ux-audit-fix-batch (3490a-3490g).md. If a needed shot is missing, take it with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>` (mirage/light/hc; 1440x900 and 1366x768).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls on the same screen; look-alike buttons with different behaviour; control in the wrong priority tier (primary action buried, rare action prominent); unclear labels/icons/tooltips; actions not in the command registry or missing shortcut/menu/Ctrl K access; next step not obvious; clutter vs wasted space; small-window (1366x768) usability; keyboard/focus. Builder deviations from the board are OK only if Flexible-tier and recorded with a reason; a deviation touching the Protected tier is high severity. High/medium usability findings go in the fix task like visual ones.
## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself (Read the images; do not rely on the builder's report). Also check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row File Edit View Media AI Tools Window Help; "Music Video" naming; AI button + estimate chip; honest UI: no control that does nothing; tokens/typography).
2. Write planning/reports/UIREVIEW-ux-audit-fix-batch (3490a-3490g).md: verdict PASS or FAIL, then a table: element | board | app | difference | severity (high = clearly visible / wrong layout or missing element; medium = noticeable styling; low = pixel-level). List MISSING items with their stated reason separately (they are not failures if the builder's reason is a real missing backing feature).
3. If any high or medium difference: write ONE fix task `planning/queue/3490z1-FIX-ux-audit-fix-batch (3490a-3490g)-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent task, Depends: UIREVIEW-ux-audit-fix-batch (3490a-3490g)) listing every difference with the board region to match, the done-when (re-shoot + Read both images + compare), and a line that a new review `3490z2-UIREVIEW-...` must follow it (copy this file's structure). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

All-themes gate (owner 2026-11-09 15:03 "make sure all themes work"): every theme â€” Mirage, Studio, Hardware, Light, Gray, Pink, High contrast (and System following the OS) â€” must render correctly: readable text/contrast, no invisible or clipped controls, meters/waveforms/selection visible, focus rings visible. UI tasks: screenshot review in EVERY theme (not only Mirage/Light) before SIGNOFF. Release QA: run `npm run qa:ui -- --matrix=nightly` (all themes x 3 sizes x 2 scales) serially; any theme failure is HIGH.

Depends (manager 2026-11-09 22:55): 3490aâ€“h now run in lane B (Cursor); wait until all are merged into develop before reviewing.

## Manager 2026-11-10 01:42
Moved out of 1.6.9 (owner SPEED: versions are checkpoints): runs after lane B 3490a-h merge, without holding the 1.6.9 private release.

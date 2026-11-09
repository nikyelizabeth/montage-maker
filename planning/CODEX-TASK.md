# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-browser-bar-panels-lock-previews
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-browser-bar-panels-lock-previews
Owns: planning/reports/UIREVIEW-FIX-browser-bar-panels-lock-previews.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Browser page (toolbar, bookmarks bar, Media sidebar previews, Bookmarks/History/Settings boxes, locked state).
Targets: planning/designs/concept/BrowserV3.png (build target) plus owner Browser rules in CURRENT-RULES (Home/Media/Lock buttons, bookmarks bar, separate boxes, settings in Security, unlock card when locked).
Evidence: planning/reports/fidelity/browser.png and the shots listed in planning/reports/FIX-browser-bar-panels-lock-previews.md. If a needed shot is missing, take it with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>` (mirage/light/hc; 1440x900 and 1366x768).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls on the same screen; look-alike buttons with different behaviour; control in the wrong priority tier (primary action buried, rare action prominent); unclear labels/icons/tooltips; actions not in the command registry or missing shortcut/menu/Ctrl K access; next step not obvious; clutter vs wasted space; small-window (1366x768) usability; keyboard/focus. Builder deviations from the board are OK only if Flexible-tier and recorded with a reason; a deviation touching the Protected tier is high severity. High/medium usability findings go in the fix task like visual ones.
## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself (Read the images; do not rely on the builder's report). Also check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row File Edit View Media AI Tools Window Help; "Music Video" naming; AI button + estimate chip; honest UI: no control that does nothing; tokens/typography).
2. Write planning/reports/UIREVIEW-FIX-browser-bar-panels-lock-previews.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity (high = clearly visible / wrong layout or missing element; medium = noticeable styling; low = pixel-level). List MISSING items with their stated reason separately (they are not failures if the builder's reason is a real missing backing feature).
3. If any high or medium difference: write ONE fix task `planning/queue/3451yi1a-FIX-FIX-browser-bar-panels-lock-previews-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent task, Depends: UIREVIEW-FIX-browser-bar-panels-lock-previews) listing every difference with the board region to match, the done-when (re-shoot + Read both images + compare), and a line that a new review `3451yi1b-UIREVIEW-...` must follow it (copy this file's structure). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

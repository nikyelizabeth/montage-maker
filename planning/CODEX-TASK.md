## STATE (updated 2026-11-08T23:30 by claude-opus)
Last commit: (report commit, see CODEX-LOG) UIREVIEW browser boxes review3 PASS
Done: CP1, CP2, CP4 (PASS, no fix task needed)
Next action: manager writes the SIGNOFF line for the Browser screen.
Failing: none (review only, no tests run)
Files in progress (uncommitted): none of mine

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-browser-boxes-review3
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-browser-boxes-review3
Owns: planning/reports/UIREVIEW-FIX-browser-boxes-review3.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Browser page (toolbar with box buttons, bookmarks bar, Media / Bookmarks / History / Settings side boxes, locked state) after FIX-browser-boxes-review3 (3451yi1b1a).
Targets: planning/designs/concept/BrowserV3.png (build target) plus owner Browser rules in CURRENT-RULES (Home/Media/Lock buttons, bookmarks bar, separate boxes, settings in Security, unlock card when locked, PIN pad kept). Previous review: planning/reports/UIREVIEW-FIX-FIX-browser-bar-panels-lock-previews-review.md (2 medium M1/M2, 8 low L1-L8). Builder report: planning/reports/FIX-browser-boxes-review3.md; decisions in planning/design/DESIGN-DECISIONS.md (entry "open-box state on the toolbar, one homepage button style, small lows").
Evidence: planning/reports/fidelity/browser.png and planning/app/shots/fix-browser-{media,media-selected,bookmarks,history,settings,locked,unlocked}-*.png at 1440x900 (no suffix) and 1366x768 (-1366 suffix), Media/Settings/locked also light and hc. If a needed shot is missing, take it with `node planning/app/checks/fix-browser-boxes-shot.mjs [1366x768]` after `npm run build`. Ignore the stale `fix-browser-*-1440x900.png` files (old uncommitted run).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; priority tiers; unclear labels/icons/tooltips; registry/shortcut/Ctrl K access; next step obvious; clutter vs wasted space; 1366x768 usability; keyboard/focus. Builder deviations from the board are OK only if Flexible-tier and recorded with a reason; a deviation touching the Protected tier is high severity.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself (Read the images; do not rely on the builder's report). Also check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row File Edit View Media AI Tools Window Help; "Music Video" naming; AI button; honest UI; tokens/typography; help text behind "?"/"i").
2. Write planning/reports/UIREVIEW-FIX-browser-boxes-review3.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity (high / medium / low), and the UX table. Confirm each item of the previous review (M1, M2, L1-L8) is fixed or justified. List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/3451yi1b1b1a-FIX-browser-boxes-review4.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3451yi1b1a, Depends: UIREVIEW-FIX-browser-boxes-review3) listing every difference with the board region to match, the done-when (re-shoot + Read both images + compare), and a line that a new review `3451yi1b1b1b-UIREVIEW-...` must follow it (copy this file's structure). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f) with explicit pathspecs (unrelated files may be staged in the index).

## Manager decisions already made
- All earlier decisions stay: board MISSING items (Downloads list, Captures, Send to project, tracker/zoom strip, "Save to Library") stay MISSING; "Clear history" keeps its 4 ranges in one menu; "Show bookmarks bar" lives in Settings, the â‹¯ menu, Tools > Browser and Ctrl+Shift+B; Lock Browser is icon-only below 1400 px.
- Homepage presets live in one "Useâ€¦" menu next to "Save" (Flexible tier, none removed).
- The pressed look is opt-in per toolbar (`pressedLook`) so other studios' toolbars are unchanged in this release; adopting it elsewhere is a separate task.
- The status-bar "Video Studio" label on the Browser page (U-c) is app chrome, outside this screen's tasks.

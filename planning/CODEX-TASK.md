## STATE (updated 2026-11-08T23:00 by claude-opus)
Last commit: f172ed7e (before this review); review commit follows
Done: 1, 2, 3 (FAIL 0 high / 2 medium / 8 low; fix 3451yi1b1a queued)
Next action: none (task done)
Failing: none (review only, no tests run)
Files in progress (uncommitted): none of mine; 19 pre-existing staged files left untouched

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-FIX-browser-bar-panels-lock-previews-review
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-FIX-browser-bar-panels-lock-previews-review
Owns: planning/reports/UIREVIEW-FIX-FIX-browser-bar-panels-lock-previews-review.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Browser page (toolbar, bookmarks bar, Media / Bookmarks / History / Settings side boxes, locked state) after FIX-FIX-browser-bar-panels-lock-previews-review (3451yi1a).
Targets: planning/designs/concept/BrowserV3.png (build target) plus owner Browser rules in CURRENT-RULES (Home/Media/Lock buttons, bookmarks bar, separate boxes, settings in Security, unlock card when locked, PIN pad kept). Previous review: planning/reports/UIREVIEW-FIX-browser-bar-panels-lock-previews.md (7 medium, 9 low).
Evidence: planning/reports/fidelity/browser.png and the shots listed in planning/reports/FIX-FIX-browser-bar-panels-lock-previews-review.md: planning/app/shots/fix-browser-{media,media-selected,bookmarks,history,settings,locked,unlocked}-*.png at 1440x900 (no suffix) and 1366x768 (-1366 suffix), Media/Settings/locked also light and hc; docs/help/browser/images/*.png. If a needed shot is missing, take it with `node planning/app/checks/fix-browser-boxes-shot.mjs [1366x768]` after `npm run build` (the script also prints layout measurements).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls on the same screen; look-alike buttons with different behaviour; control in the wrong priority tier (primary action buried, rare action prominent); unclear labels/icons/tooltips; actions not in the command registry or missing shortcut/menu/Ctrl K access; next step not obvious; clutter vs wasted space; small-window (1366x768) usability; keyboard/focus. Builder deviations from the board are OK only if Flexible-tier and recorded with a reason (planning/design/DESIGN-DECISIONS.md); a deviation touching the Protected tier is high severity. High/medium usability findings go in the fix task like visual ones.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself (Read the images; do not rely on the builder's report). Also check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row File Edit View Media AI Tools Window Help; "Music Video" naming; AI button; honest UI: no control that does nothing; tokens/typography; help text behind "?"/"i").
2. Write planning/reports/UIREVIEW-FIX-FIX-browser-bar-panels-lock-previews-review.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity (high = clearly visible / wrong layout or missing element; medium = noticeable styling; low = pixel-level), and the UX table. Confirm each item of the previous review (#1-#13, U1-U7) is fixed or justified. List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/3451yi1b1a-FIX-browser-boxes-review3.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3451yi1a, Depends: UIREVIEW-FIX-FIX-browser-bar-panels-lock-previews-review) listing every difference with the board region to match, the done-when (re-shoot + Read both images + compare), and a line that a new review `3451yi1b1b-UIREVIEW-...` must follow it (copy this file's structure). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions already made
- Board MISSING items (Downloads list, Captures, Send to project, tracker/zoom strip, "Save to Library") stay MISSING (no backing feature); not failures.
- "Clear history" keeps all four ranges behind one menu; the Security tab keeps its own clearing and the plain-text history warning wording (test R5).
- "Show bookmarks bar" lives in Settings, the â‹¯ menu, Tools > Browser and Ctrl+Shift+B; the Bookmarks box no longer has the checkbox (intended).
- At windows below 1400 px the Browser lock is icon-only (distinct page+padlock glyph, tooltip "Lock Browser: â€¦"); at 1400 px and wider it also shows the words "Lock Browser".

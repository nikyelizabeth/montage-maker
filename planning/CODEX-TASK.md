## STATE (updated 2026-11-10 by claude-opus)
Last commit: (this commit) UIREVIEW-UX-player-real-page: FAIL, fix task 3511a1 queued (claude-opus)
Done: 1 (all board + app shots Read), 2 (report written), 3 (fix task queued)
Next action: none (task done); runner picks the next queue file
Failing: none run (review only; no code changed)
Files in progress (uncommitted): none of mine (pre-existing dirty planning/ paths left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-player-real-page
Release: 1.6.10
Lane: A
Size: small
Depends: UX-player-real-page
Owns: planning/reports/UIREVIEW-UX-player-real-page.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: the Player page (empty state and playing) and the small floating player on the Library page (OP-2, audit F12).
Targets: planning/designs/concept/PlayerV3.png (playing page look). The empty state has no board: judge it against docs/spec/ux-guidelines.md and the Home/Library card look.
Evidence: planning/app/shots/player-page-empty-1366x768.png, player-page-empty-1440x900.png, player-page-playing-1366x768.png, player-page-playing-1440x900.png, player-page-float-library-1366x768.png, player-page-float-library-1440x900.png and planning/reports/UX-player-real-page.md. To re-shoot (also Light / High contrast): `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-player-real-page.mjs` after `npm run build`.

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls on the same screen; look-alike buttons with different behaviour; control in the wrong priority tier; unclear labels/icons/tooltips; actions not in the command registry or missing shortcut/menu/Ctrl K access; next step not obvious; clutter vs wasted space; small-window (1366x768) usability; keyboard/focus. Specific to OP-2: the pill says "â— Player â–¾" on the Player page; the floating player shows only on the page where Play next / Add to queue was used, closes with âœ•, and never appears on Jobs/Split/Convert/Home by itself.
## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself (Read the images; do not rely on the builder's report). Also check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row File Edit View Media AI Tools Window Help; one page selector on the left; honest UI: no control that does nothing; tokens/typography; all themes).
2. Write planning/reports/UIREVIEW-UX-player-real-page.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity (high = clearly visible / wrong layout or missing element; medium = noticeable styling; low = pixel-level). List MISSING items with their stated reason separately (they are not failures if the builder's reason is a real missing backing feature).
3. If any high or medium difference: write ONE fix task `planning/queue/3511a1-FIX-UX-player-real-page-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent task, Depends: UIREVIEW-UX-player-real-page) listing every difference with the board region to match, the done-when (re-shoot + Read both images + compare), and a line that a new review `3511a2-UIREVIEW-...` must follow it (copy this file's structure; review-loop cap: at most one fix round). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (from the builder)
- Every "Play" opens the Player page; only Play next / Add to player queue float (safest reading of OP-2).
- The floating player hides on other pages (queue kept); the Player page adopts the queue so it does not float again.
- The pill and Home tab use the registry shortLabel "Player"; menus and Ctrl K keep "Media Player".

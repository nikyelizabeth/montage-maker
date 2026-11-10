# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-UX-player-real-page-review
Release: 1.6.10
Lane: A
Size: small
Depends: FIX-UX-player-real-page-review
Owns: planning/reports/UIREVIEW-FIX-UX-player-real-page-review.md, planning/reports/fidelity (review images only), planning/queue-hold (one polish note file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. This is the FINAL review of the Player page work (review-loop cap: one fix round only, already used by FIX-UX-player-real-page-review). Screen: the Player page (empty and playing) and the small floating player on the Library page (OP-2, audit F12).
Targets: planning/designs/concept/PlayerV3.png (playing page look). The empty state has no board: judge it against docs/spec/ux-guidelines.md and the Home/Library card look.
Evidence (all three themes): planning/app/shots/player-page-{empty,playing,float-library}-{1366x768,1440x900}.png (Mirage) and player-page-<state>-{light,hc}-<size>.png; side-by-sides planning/reports/fidelity/player-page-fix-playing-{1366x768,1440x900}.png; the builder's report planning/reports/FIX-UX-player-real-page-review.md (D1..D13 table); the previous review planning/reports/UIREVIEW-UX-player-real-page.md. To re-shoot: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-player-real-page.mjs [--themes=mirage,light,hc]` after `npm run build` (the check also asserts D1-D9 in the DOM).

UX check (owner philosophy 2026-11-08): beyond the board, report in a second table: duplicate controls on one screen; look-alike buttons with different behaviour; wrong priority tier; unclear labels/icons/tooltips; actions without registry/shortcut/menu/Ctrl K access; next step not obvious; clutter vs wasted space; 1366x768 usability; keyboard/focus; all themes readable.

## Checkpoints
1. Read EVERY board PNG and EVERY app shot yourself (images, not the report). Check the standing rules in planning/CURRENT-RULES.md (menu row; one page selector on the left; honest UI; tokens; all themes; taskbar-safe).
2. Write planning/reports/UIREVIEW-FIX-UX-player-real-page-review.md: verdict PASS or FAIL, then a table element | board | app | difference | severity, then the MISSING list with reasons (accepted or not). Done when: the report exists with both tables and a verdict.
3. No new fix task (loop cap). Any remaining high/medium difference: write ONE note file `planning/queue-hold/3511a3-POLISH-player-page-v5.md` (visual polish v5) listing them. Then set Status: done.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made)
- Every "Play" opens the Player page; only Play next / Add to queue float (OP-2).
- On the Player page the studio tabs are hidden; the left pill is the only page selector; the bar keeps Compare A/B and AI.
- One placement per command: Compare in the bar; Shuffle / Repeat / Clear in the playlist header; Queue only on the float (☰); Stop, Mark In/Out, Clear marks, Loop this item, Normalize, Fit/Zoom, Fullscreen, Open in its own window in the transport's "⋯" menu (all keep their keys and Media menu entries). Detach and Info no longer have their own buttons on the page (Info = playlist card toggle; Detach = ⋯ menu).
- The bar does not say "Saved" next to the item title (the Player saves nothing; the board's "Saved" refers to a project). Builder decision, honest UI.
- Search box, Share review link, section/marker strip, comments, loudness panel stay MISSING (no backing feature). Subtitles shows only when the video has subtitle tracks (the demo clips have none).
- Playlist lengths come from each file's metadata via the media protocol; protected items and pictures show "–" (never probed).

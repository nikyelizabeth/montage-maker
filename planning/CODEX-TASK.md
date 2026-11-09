## STATE (updated 2026-11-09T00:30 by claude-opus)
Last commit: (this commit) UIREVIEW report FAIL (2 medium), fix task 3451yi1x1a queued
Done: CP1 (4 boards + 22 ops shots + combined baseline read), CP2 (report with both tables), CP3 (fix file 3451yi1x1a)
Next action: none in this task; fix task 3451yi1x1a then review 3451yi1x1b.
Failing: none (no code changed)
Files in progress (uncommitted): none of mine (pre-existing dirty paths from other sessions left untouched)

# Task

Status: done
Output: see CODEX-LOG line
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-one-page-selector-left
Release: 1.6.9
Lane: A
Size: small
Depends: UX-one-page-selector-left
Owns: planning/reports/UIREVIEW-UX-one-page-selector-left.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this change; review it strictly and independently. Change: ONE page selector on the LEFT of every studio bar (owner 2026-11-08 23:09): the "â— <Studio/Page> â–¾" pill lists the 3 studios + Home, Library, Player, Browser, Split, Convert, Jobs; the centred page menu is gone; Home keeps its tab row.
Targets: planning/designs/concept/MainV3.png, VideoEditorV3.png, BrowserV3.png, HomeV2.png (studio pill at left; Home tab row).
Evidence: planning/app/shots/ops-<video|video-advanced|library|browser|music|home>-<mirage|light>-<1366x768|1440x900>.png and planning/reports/UX-one-page-selector-left.md. Re-shoot with `node planning/app/checks/ux-one-page-selector-shots.mjs` (needs `npm run build`) if a shot is missing.

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls on the same screen (pill vs Video|Music|Music Video tabs is an accepted studio shortcut per the task); look-alike buttons with different behaviour; control in the wrong priority tier; unclear labels/tooltips; destinations not in the command registry / Ctrl K; small-window (1366x768) usability (Video Quick drops the studio tabs below 1440 px: judge it); keyboard/focus (Tab to pill, arrows in its menu). Builder deviations are OK only if Flexible-tier and recorded in planning/design/DESIGN-DECISIONS.md with a reason.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself. Also check the standing owner rules in planning/CURRENT-RULES.md (menu row File Edit View Media AI Tools Window Help; "Music Video" naming; AI button + estimate chip always visible in bars with Export; one page selector at the left).
   Done when: each image is listed as read in the report.
2. Write planning/reports/UIREVIEW-UX-one-page-selector-left.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity (high/medium/low). MISSING items with their reason listed separately.
   Done when: the report exists with verdict and both tables.
3. If any high or medium difference: write ONE fix task `planning/queue/3451yi1x1a-FIX-UX-one-page-selector-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent task, Depends: UIREVIEW-UX-one-page-selector-left) listing every difference, the done-when (re-shoot + Read both images + compare), and a line that a new review `3451yi1x1b-UIREVIEW-...` must follow it. Then set Status: done.
   Done when: fix file exists (or PASS) and Status is done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f), subject ending with (<Agent>).

## Manager decisions (already made by the builder, do not re-ask)
- The pill's aria-label starts "Page: <name>" (keeps the qa:ui harness and screen readers working).
- Video Quick below 1440 px hides the studio tabs (the AI button was clipped by ~20 px at 1366x768); the pill lists the studios there.
- Player bar pill reads "â— Player â–¾" (was "â— Player studio â–¾": the Player is a page, not a studio).

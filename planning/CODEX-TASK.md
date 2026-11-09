## STATE (updated 2026-11-09 by claude-opus)
Last commit: 80da2292 1.6.9 FIX one page selector review CP4 (review commit follows)
Done: CP1 (33 images read), CP2 (report PASS 0 high/0 medium/6 low), CP4 (PASS, no fix task)
Next action: manager writes SIGNOFF line.
Failing: none
Files in progress (uncommitted): none (pre-existing dirty paths from the entry snapshot left uncommitted)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-UX-one-page-selector-review
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-UX-one-page-selector-review
Owns: planning/reports/UIREVIEW-FIX-UX-one-page-selector-review.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this change; review it strictly and independently. Screen: the studio bar's left page pill and the Video | Music | Music Video studio tabs, on studio bars (Video Quick/Advanced, Music, Music Video Quick/Advanced) and page bars (Library, Browser, Split, Convert, Jobs).
What the fix did (planning/reports/FIX-UX-one-page-selector-review.md): D1 on a page bar no studio tab is checked (project studio keeps the tab stop + a small dot); D2 Music Video Studio shows the three tabs with Music Video checked (Advanced from 700 px, Quick from 1440 px, same as Video); D4 pill dot in studio colour (Video `--track-5` blue, Music `--mirage-pink`, Music Video `--mirage-violet`, pages `--muted`, Browser `--ok`).
Targets: planning/designs/concept/MainV3.png, VideoEditorV3.png, BrowserV3.png ("Combined" on boards = "Music Video").
Evidence: planning/app/shots/ops-<video|video-advanced|library|browser|music|musicvideo|musicvideo-advanced|home>-<mirage|light>-<1366x768|1440x900>.png (from `node planning/app/checks/ux-one-page-selector-shots.mjs`, 124/124). If a needed shot is missing (e.g. hc), take it with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>`.
Previous review: planning/reports/UIREVIEW-UX-one-page-selector-left.md (D1, D2 medium; D4 low; M-1/M-2 manager items, not in scope).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls on the same screen; look-alike buttons with different behaviour; control in the wrong priority tier; unclear labels/icons/tooltips; actions not in the command registry or missing shortcut/menu/Ctrl K access; next step not obvious; clutter vs wasted space; small-window (1366x768) usability; keyboard/focus (roving tab stop on page bars). Builder deviations from the board are OK only if Flexible-tier and recorded with a reason; a deviation touching the Protected tier is high severity.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot listed above yourself (Read the images). Also check the standing owner rules in planning/CURRENT-RULES.md that apply (ONE page selector on the left; menu row File Edit View Media AI Tools Window Help; "Music Video" naming; AI button + estimate chip; honest UI; tokens only).
   Done when: every image path is named in the report as read.
2. Write planning/reports/UIREVIEW-FIX-UX-one-page-selector-review.md: verdict PASS or FAIL, then a table element | board | app | difference | severity (high / medium / low), and the UX table.
   Done when: the report exists with both tables and a verdict.
3. If any high or medium difference: write ONE fix task `planning/queue/3451yi1x1c-FIX-UX-one-page-selector-review2.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from FIX-UX-one-page-selector-review, Depends: UIREVIEW-FIX-UX-one-page-selector-review) listing every difference with the board region to match and done-when (re-shoot + Read both images + compare), plus a line that a new review `3451yi1x1d-UIREVIEW-...` must follow it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f). Commit subjects end with (<Agent>).

## Manager decisions (from the fix task, do not re-ask)
- On a page, no studio tab is shown as active (the pill names the page); the tabs stay as a studio shortcut. The project's studio keeps the roving tab stop and a small `--accent-2` dot (Flexible tier, DESIGN-DECISIONS 2026-11-09).
- Music Video Studio shows the same three tabs as the other studios, under Video's width rules (Quick <1440 px: no tabs).
- Pill dot colours come from existing tokens; `--track-5` used as Video blue because no studio-blue token exists.
- The pill, the shared page list, the 10-item pill menu, aria-label "Page: <name>" and Video Quick <1440 px hiding the tabs stay unchanged. The Browser breadcrumb from BrowserV3 stays omitted (second page selector).
- Known low: in light theme the project-studio tab reads slightly lighter than the other two tabs (hint only).
- 152 qa:ui baselines with whole-screen drift (not from this change) stay a manager item; only 16 studio-bar rows were refreshed.

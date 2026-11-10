## STATE (updated 2026-11-10 by claude-opus)
Last commit: (this commit) UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now review PASS
Done: 1, 2, 4 (PASS; low items to planning/queue-hold/3462h1d1-FIX-tile-sizes-hc-polish-v5.md per manager note)
Next action: none; manager writes SIGNOFF.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now, FIX-tile-badge-overlap
Owns: planning/reports/UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build these changes; review them strictly and independently. Two changes:
- 3462h1c FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now (commits efbbdbfe, e95f3bd3, 8a690f79): High contrast on the Light skin (`:root[data-contrast='high'][data-theme='light']`), Light lit-vs-idle meter. Report planning/reports/FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md.
- 3462h1c1 FIX-tile-badge-overlap: media-tile length badge and panel chips ("shared"/P1/P2) moved, with the clip number, into one bottom row (`.tile-br`, styles.css; MediaLibrary.tsx Card). Report planning/reports/FIX-tile-badge-overlap.md.
Targets: planning/designs/concept/MainV3.png (Video studio, media tiles, transport/meter). Rules: all-themes gate (owner 2026-11-09 15:03), ux-guidelines.
Evidence: test/ui/baselines/video-{mirage,studio,hardware,light,gray,pink,hc,hc-light}-1366x768@100.png, music-{...}-1366x768@100.png and the hc-light rows, plus the shots listed in the two reports. If a needed shot is missing (Compact/Large tile size, a tile with P1/P2 chips, keyboard focus on a tile), take it with an existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>`.

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; wrong priority tier; unclear labels/icons/tooltips; command registry / shortcut / Ctrl K access; next step obvious; clutter vs wasted space; small-window (1366x768) usability; keyboard/focus. Builder deviations from the board are OK only if Flexible-tier and recorded with a reason; a deviation touching the Protected tier is high severity. High/medium usability findings go in the fix task like visual ones.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself (Read the images; do not rely on the builders' reports). Check in all 8 themes: tile "shared" chip and length badge side by side and both readable; no badge covers the clip number, status badges, hover â‹¯/âœ• or the focus ring; HC-light visibly higher contrast than Light; Light idle vs lit meter distinguishable. Also check the standing owner rules in planning/CURRENT-RULES.md (menu row File Edit View Media AI Tools Window Help; "Music Video" naming; AI button + estimate chip; honest UI; tokens/typography).
2. Write planning/reports/UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity (high = clearly visible / wrong layout or missing element; medium = noticeable styling; low = pixel-level). List MISSING items with their stated reason separately.
   Done when: the report lists every image Read and has both tables.
3. If any high or medium difference: write ONE fix task `planning/queue/3462h1d1-FIX-UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent tasks, Depends: UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now) listing every difference with the board region to match, the done-when (re-shoot + Read both images + compare), and a line that a new review `3462h1d2-UIREVIEW-...` must follow it (copy this file's structure). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f), subject ending `(claude-opus)`.

## Manager decisions
- (builder decision, FIX-tile-badge-overlap) One bottom row for clip number (left), panel chips and length badge (rightmost); items that do not fit on a narrow tile wrap onto a line ABOVE (flex row-reverse + wrap-reverse), never over each other. Preferred over stacking by the 3462h1b reviewer.
- Ink and scrim tokens (--on-scrim, --scrim) stay unchanged.

## Manager 2026-11-10 01:00: LAST review round for the theme sweep. If differences remain, write any fix task into planning/queue-hold/ (not planning/queue) and mark it for visual polish v5 (3465b); do not queue another review.

## STATE (updated 2026-11-07 by claude)
Last commit: see git log (1.6.8 UX: Home visual density)
Done: CP1-CP6 (grid 4 cols, create row incl. Combined, greeting+clock chip, sidebar panels, section labels, shot + compose)
Next action: none for this task; Jobs % bar needs per-job progress in HubView props (follow-up 3444f9a-UX-home-jobs-progress.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-home-visual-density
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: src/renderer/src/components/HubView.tsx, HomeTopBar.tsx, Home CSS in styles.css
Must-not-touch: native/, project format, export pipeline

## Goal
Manager fidelity review 2026-11-07 20:52 PT of planning/reports/fidelity/home.png (HomeV2 left, app right): layout regions are right, but the look is still far from the mockup. Fix these visual gaps only (no new features). Target: planning/designs/concept/HomeV2.png.

## Checkpoints (one commit each)
1. Recent grid: 4 columns at 1440 (auto-fill minmax(200px,1fr)), thumbnail 16:9 about 110 px tall (today ~3 columns and ~180 px â€” cards are twice the mockup size). Kind badge chip bottom-left on the thumbnail (Music pink / Combined purple / Video blue / Image teal / Live orange / Document amber) and star top-right, as HomeV2.
2. Create row: show every studio that exists (Music, Combined, Video â€” `new-combined` is in CREATE_ACCENT but not rendered; find why and show it), each card with icon tile, name, hint and the studio-accent top border at the mockup size (6 across, ~110 px tall). "Open projectâ€¦" stays as the last card. Studios that are not built (Live, Image, Document) are not shown â€” list them as MISSING with their task ids in the report.
3. Greeting + clock: greeting Space Grotesk 600 28 px; clock is the compact chip from HomeV2 (date small caps + time in Share Tech Mono, studio accent pink, ~30 px), not the large white boxed clock.
4. Right sidebar cards: same panel style as HomeV2 (10 px radius, #13151B, drag-handle section labels in caps 10 px +0.6); Jobs shows the progress-row layout (name, %, bar) when a job exists and the compact empty line otherwise; sidebar width 300 px like the mockup.
5. Section labels CREATE / RECENT PROJECTS with the drag handle glyph and caps style; spacing per HomeV2 (24 px page padding, 16 px gaps).
6. Re-run ux-home-fidelity-shot, recompose planning/reports/fidelity/home.png, update the Home checklist (PASS/MISSING + task id only), typecheck, npm test, build.

## Done when
- Side-by-side shows the same density and proportions as HomeV2 (4 cards per row, small create cards, compact clock).
- Checklist has no FAIL, only PASS or MISSING with a task id.

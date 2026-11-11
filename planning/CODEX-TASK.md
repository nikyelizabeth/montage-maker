## STATE (updated 2026-11-11 by Claude)
Last commit: see git log (UX-library-export-screens21a fix)
Done: CP1-CP4, CP6, CP7 (CP5 Projects-place seed not possible: saveProject blocks in harness)
Next action: none; review 21b queued.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Id: UX-library-export-screens21a-FIX-UX-library-export-screens2-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-UX-library-export-screens2
Owns: src/renderer/src/components/LibraryView.tsx, src/renderer/src/styles.css (Library filter chips + places only), planning/app/checks/ux-library-export-screens2.mjs, planning/app/shots/ux-library-export-screens2, planning/reports/UX-library-export-screens21a-FIX-UX-library-export-screens2-review.md
Must-not-touch: src/shared/library.ts, native/, planning/reports/fidelity/SIGNOFF.md, any baseline unrelated to Library

# Goal
Fix the differences found in planning/reports/UIREVIEW-UX-library-export-screens2.md (read it; Verdict FAIL). Read the LibraryV1.png board and re-shoot the app; list every difference again in the report.

## Checkpoints
1. (#1 medium) Remove duplicate filter controls: each filter (Type, Tags, Rating/favourites, Date, Resolution) has exactly ONE on-screen control. Keep the chip row as the single control and drop the legacy toolbar "All types", "Any tag" selects and the favourites checkbox (their state is the same filter state; no feature is lost). Keep "Any state" and search if they have no chip equivalent. Done when: the harness asserts no two controls bind the same filter and every previous filter is still reachable.
2. (#2 medium) Compact the filter area toward the board: one strip with ALL MEDIA count, chips and Grid/List; move sort/grouping/subfolders into that strip or an overflow; grid starts higher. Done when a 1366x768 shot shows at least 2 full grid rows and no clipped controls.
3. (#3 low) Merge the "N selected / select all / clear" line into the single selection action bar.
4. (#4 low) Move the "Your Library: kept on this computerâ€¦" paragraph and duplicate "Library" heading behind the existing "?" InfoTip.
5. (#5 low) Seed a project reference in the harness and shoot the Projects place once.
6. Shots: Mirage, Light, HC at 1440x900 plus Mirage at 1366x768; compose side-by-side with `npm run fidelity:compose`; typecheck + library-ui, libraryCardCss, uiLibrary, qaUi tests; full `npm test` before the last commit (CSS changed).
7. Queue the new review `UX-library-export-screens21b-UIREVIEW-UX-library-export-screens2.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md).

## Manager decisions
- Chip row wins over legacy selects (board intent; no feature removed).
- Trash/Documents/Licence stay hidden (no backing data).
- Review-loop cap: this is the one fix round; leftovers go to queue-hold.


## Moved from lane B (2026-11-11T10:16:56)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.


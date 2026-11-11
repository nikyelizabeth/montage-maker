# UX-library-export-screens21a-FIX-UX-library-export-screens2-review

Agent: Claude
Result: partial (CP5 Projects-place shot not possible, see Not done)
Release 1.6.11 · Lane A · touched: `src/renderer/src/components/LibraryView.tsx` (Toolbar, header, selection bar), `src/renderer/src/styles.css` (Library toolbar/chips only), `planning/app/checks/ux-library-export-screens2.mjs`.

## What changed
1. (#1) Removed the legacy toolbar "All types" select, "Any tag" select and favourites checkbox. Type/Tags/Rating each have ONE control: the chip row. State, Protection (non-plain), search remain.
2. (#2) One strip: chips + search + State + view (grid/table/list) + "Sort ▾" (sort, order, group, subfolders, thumbnail size behind it, now at every height). Chip labels are inline instead of stacked. Grid starts at y=292 (1440x900) / y=285 (1366x768).
3. (#3) "N selected / select all / clear" now live in the single selection action bar when something is selected; the separate line shows only the hint (nothing selected) or in picker mode.
4. (#4) The "Your Library: kept on this computer…" paragraph is now in an InfoTip next to the title; the one-item breadcrumb ("Library") is hidden (shown only when it has 2+ levels).
5. (#5) NOT done (see below).

## Checks (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/library-ui.test.ts test/libraryCardCss.test.ts test/uiLibrary.test.ts test/qaUi.test.ts`: tests 26, pass 26, fail 0 (qaUi.test.ts matched no file; the others ran).
- Full `npm test`: tests 3863, pass 3860, fail 0 (3 skipped/other).
- `npm run build`: ok.
- Harness `ux-library-export-screens2.mjs` (via hw.ps1): `ALL PASS`. Key lines: no duplicate filter controls `{"typeSelect":false,"tagSelect":false,"favBox":false}` and exactly 1 tag select; State/search/3 view buttons/Sort toggle present; info paragraph gone; `grid starts high … (1440x900) {"gridTop":292,"fullRowsFit":3,"clipped":0}`; `(1366x768) {"gridTop":285,"fullRowsFit":2,"clipped":0}`; Type/Rating chips still drive the filter.

## Shots
planning/app/shots/ux-library-export-screens2/library-chips-{mirage,light,hc}-1440x900.png, library-chips-mirage-1366x768.png. Side-by-side: planning/reports/fidelity/UX-library-export-screens21a-sbs.png (board | app, Mirage 1440x900). I read the Mirage 1440 and 1366 shots (Light/HC re-shot by the same script; not re-read).

## Differences vs board (table)
| element | board | app | status |
|---|---|---|---|
| Filter strip | one row incl. ALL MEDIA count | chips + search/State/view/Sort on 2-3 wrapped lines (Rating chip and search wrap below at 1440) | partial: acceptable density, one control per filter; left for polish v5 |
| Filter controls | dropdown chips | segmented chips (shared SegmentedControl) | kept (Flexible tier) |
| Selection | outline + inspector | outline + single action bar (count, select all, clear, actions) | fixed |
| Info text | none | behind "i" next to title | fixed |
| Projects place | project rows | not shown without references | MISSING in shot: could not seed (below) |
| Trash/Documents/Licence | present | hidden | MISSING, no backing data (manager decision) |

## Not done
- CP5 (Projects place shot): `window.api.saveProject(...)` with a `filePath` never resolves in the harness (10 s timeout), so no project reference could be recorded. The harness logs `SKIP project reference not seeded` and keeps the Projects-place check conditional on seeding. Follow-up for polish v5: seed via a real project open/save flow.
- Light/HC at 1366x768 not shot (only Mirage requested).

## Follow-up queued
planning/queue/UX-library-export-screens21b-UIREVIEW-UX-library-export-screens2.md (Opus review; last round per review-loop cap).

Manager: delete — none.

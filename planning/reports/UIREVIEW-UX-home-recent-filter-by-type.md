# UIREVIEW-UX-home-recent-filter-by-type

Agent: Claude
Result: done
Verdict: **FAIL** (1 medium, 2 low). One fix task queued: `UX-home-recent-filter-by-type1a-FIX-keep-menu-open.md`.

Reviewed all six shots (dropdown/filtered-music/empty, mirage + light) in `planning/reports/UX-home-recent-filter-by-type/`. No concept board exists; reviewed against the owner request in the builder report. No product code or tests were run or changed.

| Element | Required | App | Difference | Severity |
|---|---|---|---|---|
| Type control | Click Type to choose project types (not sort by extension) | Type opens a menu: All types, Video (1), Music (2), Music Video (1) | None. Counts shown, "Music Video" naming correct | OK |
| Button label | Show active filter | "Type: Music" / "Type: Music Video", highlighted like the active sort | None. Clear in both themes | OK |
| Multi-select | Choose several types | Builder report: the menu closes after every click | Choosing Video + Music takes two open/click cycles. Only "All types" shows a check mark in the shot, so the state of each row is hard to read | **Medium** |
| Menu rows | Same treatment per row | "All types" is a highlighted row with a check; other rows have large muted type icons and no checkbox | Icons are oversized and low contrast, and look like they sit in a checkbox column. Selection state per row is not obvious | Low |
| Empty state | Explain the empty result and offer a way out | "No Music Video projects yet" plus a primary "Show all types" button | Clear and honest. The text does not say a filter is active, though the "Type: Music Video" button next to it does. The page stat reads "3 projects" while a filter is active | Low |
| Duplicate controls | None | Sort row has Recent, Name, Type, Favourites: one Type control only | None | OK |
| Keyboard / Esc / outside | Esc and outside dismiss | Harness check reports Esc closes (18/18) | Not visible in shots. Accepted from the harness output | OK |
| Small-window fit | Menu stays inside the window | Only 1440x900 shown. The menu overlaps the right Library card, which is acceptable for a popup | Smaller sizes not evidenced | Low (not blocking) |
| Themes | Readable in all themes | Mirage and light fine | The other themes were not shot | Not covered |
| Standing rules | Music Video naming, no fake UI | Followed | None | OK |

## Fix task (medium)
Keep the Type menu open while toggling, show a check on every selected row, and close on Esc or outside click. Details are in the queued file.

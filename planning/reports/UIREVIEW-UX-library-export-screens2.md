# UIREVIEW-UX-library-export-screens2

Agent: Claude
Result: done
Verdict: **FAIL** (2 medium, 3 low; no high)
Release: 1.6.11 · Lane A · Review of `6a3710f4` (cursor)

Evidence read (images viewed): `planning/designs/concept/LibraryV1.png`, `planning/app/shots/ux-library-export-screens2/library-chips-{mirage,light,hc}-1440x900.png`. Not re-shot: no shot is missing. Not reviewed (no evidence exists): 1366x768, 125-200% scales, Studio/Hardware/Gray/Pink themes.

## Differences

| # | Element | Board | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Filter chrome (Type/Date/Resolution/Tags/Rating) | One compact row of dropdown chips beside "ALL MEDIA · N" and Grid/List | Two stacked rows: a labelled segmented-control row (Type/Date/Resolution/Tags/Rating) AND the legacy toolbar row (search, "All types", "Any state", "Any tag", favourites checkbox) | **Duplicate controls**: Type is set by chips and by the "All types" select; Tags by the "Any tag" chip select and the "Any tag" toolbar select; Rating by "Any ★" and by the ★ checkbox. Two controls for one filter breaks "one command = one control" and is unclear which wins | **medium** |
| 2 | Vertical density / 1366x768 | Filters+sort in one ~40px strip, grid starts near the top | Header, info line, "Library" heading, chip row, toolbar row, sort row, selection summary, selection bar all precede the grid (grid starts ~y=420 of 900) | At 1366x768 the grid would have roughly 2 rows of room; clutter pushes the main content down. Not shot at 1366x768 | **medium** |
| 3 | Selection feedback | Selected card outlined, inspector shows it | "1 selected · select all (5) · clear" line AND a second "1 selected" action bar directly below it | Redundant selection summary | low |
| 4 | Info line + "Library" heading | none | Banner "Your Library: kept on this computer…" plus a bold "Library" sub-heading repeated under the studio title | Explanation paragraph in the working UI; CURRENT-RULES "Help text stays out of the way" says this belongs behind "?" (pre-existing text, but sits inside the changed region) | low |
| 5 | Sidebar places | Projects group with project rows, Smart collections, Folders, Captures, Trash | Projects group absent in shots (no references in fixture), Captures present, Protected folders/Collections/Smart collections/Tags present | Accepted: Projects appears only with real references (honest). Not demonstrated in any shot, so the Projects place is unverified visually | low |
| 6 | Inspector | Duration/Format/Colour/Size/Shot/Where/Used in/Licence, tags, Open in Video + Send to | Duration/Format/Colour/Size/Stored as, tags, Play / Add to project / Send to | Where/Licence/Shot-date absent (no backing data, OK); primary action is Play rather than Open in Video: Flexible tier, fine | info |
| 7 | Themes | n/a | Mirage, Light, HC render legibly; chips, focus ring and active state visible | OK in the three shot themes; other themes not shown | info |

## MISSING with builder reason (accepted, reasons hold)
- Documents kind: no `AssetKind` for documents.
- Trash place: removed copies are not browsable assets; honest to hide.
- Licence field / "licence?" badge: no model field; never faked.
- Rating other than favourite: only favourite is stored.
- V2 content search / WHERE: deferred.

## Owner-rule checks
- Menu row present (File Edit View Media AI Tools Window Help): PASS.
- One page selector on the left (Library pill): PASS.
- Tokens/shared SegmentedControl used; Tags select is `qa-ui-allow` marked (one-off select): acceptable only if folded into fix #1.
- Honest UI (no fake Trash/licence/Documents list): PASS.
- Chip rows vs "no duplicate on-screen controls" (UX philosophy 2026-11-08): **FAIL** (#1).

## Recommendation
FAIL on #1 and #2. One fix task queued: `planning/queue-b/UX-library-export-screens21a-FIX-UX-library-export-screens2-review.md`, followed by a new review `UX-library-export-screens21b-UIREVIEW-UX-library-export-screens2`. Per the review-loop cap, any remaining differences after that go to queue-hold for polish v5.

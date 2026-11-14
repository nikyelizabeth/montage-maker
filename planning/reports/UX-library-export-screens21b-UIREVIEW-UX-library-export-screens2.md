# UX-library-export-screens21b-UIREVIEW-UX-library-export-screens2

Agent: claude-opus
Result: done (review complete; last round under the review-loop cap)
Verdict: **FAIL** (0 high, 1 medium, 4 low). The duplicate-control blocker (#1) is fixed. One medium layout difference is still open (vertical density, worst at 1366x768). It goes to queue-hold (visual polish v5). No new fix task is queued.
Release: 1.6.11 · Lane A · Review of fix `UX-library-export-screens21a` (Library: filter strip, places, selection bar, inspector)

## Evidence (I opened and looked at each image)
- Board: `planning/designs/concept/LibraryV1.png`
- App: `planning/app/shots/ux-library-export-screens2/library-chips-mirage-1440x900.png`, `library-chips-light-1440x900.png`, `library-chips-hc-1440x900.png`, `library-chips-mirage-1366x768.png`
- Side-by-side exists: `planning/reports/fidelity/UX-library-export-screens21a-sbs.png`
- Not re-shot. All the listed shots exist and show the fixed build. There is no shot of the Projects place (the builder could not seed one, see #5). I had no evidence for Light/HC at 1366, for 125-200% scale, or for the Studio/Hardware/Gray/Pink themes.
- Note on the shots: the Date chip shows "Week" because the check script clicks Week (line 166) before it shoots (line 188). This comes from the harness. It is not the app's default.

## Previous findings: were they fixed?
| # | Previous finding | Now | Status |
|---|---|---|---|
| 1 (medium) | Duplicate filter controls ("All types", "Any tag" toolbar select, ★ checkbox) | Gone. Type, Date, Resolution and Rating each have one chip group, and Tags has one select. The toolbar row now holds only search, State, view and Sort | **fixed** |
| 2 (medium) | Vertical density: the grid started near y=420 | With one item selected, the grid now starts near y=347 at 1440x900 and near y=340 at 1366x768. Before the grid there are still the title row, the chip row, a wrapped Rating row, the search/State/view/Sort row, a row holding only "Find duplicates…", and the selection bar. At 1366x768 with a selection, **only one full row of cards** is visible (the 2nd row is cut off at about 627). The harness reports `fullRowsFit:2`, but it measures before a card is selected (check line 102 vs shot line 188), so it misses the selection bar | **partly fixed, still medium** |
| 3 (low) | Selection count shown twice | One action bar now holds "1 selected · select all (5) · clear" and the actions | **fixed** |
| 4 (low) | Info paragraph + repeated "Library" heading | The paragraph is behind an "i" InfoTip next to "All media 5 items", and the one-level breadcrumb is hidden | **fixed** |
| 5 (low) | Projects place never shown in a shot | Still not shown. The builder logs `SKIP project reference not seeded` (saveProject with filePath times out in the harness) | **open (unverified), low** |

## Differences (board vs app, Mirage 1440x900 unless noted)
| # | Element | Board | App | Difference | Severity |
|---|---|---|---|---|---|
| A | Filter/sort strip | One ~40 px row: "ALL MEDIA · 2,184", Type/Date/Resolution/Tags/Rating dropdown chips, Grid/List, Size slider | Labelled segmented groups on 2 rows (Rating wraps alone onto row 2), then a 3rd row with search, State, view and Sort, then a 4th row with only "Find duplicates…" right-aligned | 4 control rows instead of 1. The "Find duplicates…" row is mostly empty (the board puts Find duplicates in the top bar). Together with the selection bar, this leaves only one full card row at 1366x768 | **medium** |
| B | Bottom of main panel | No footer, the grid runs to the bottom | "Preparation: Balanced · Everything is prepared" and "Library folder: C:\…\fresh-… · change… move… back up… restore…" take about 80 px (about 100 px at 1366, because "restore…" wraps) | This was already there before the fix and is not on the board. It takes grid space from the main view. A candidate for one compact line or a Library settings popover | low |
| C | "library ▾" button, top-left of main panel | none (the board has "ALL MEDIA · count" there) | A lowercase "library ▾" dropdown sits before the title | Its purpose is unclear from the shot, and it is lowercase, unlike the other labels. Not in the board | low |
| D | "include subfolders" checkbox in the header | none | Checkbox next to Import folder (an import option). The Sort popover also has a different "subfolders" (view) option | Same word for two different things. A label like "Import subfolders" would remove the ambiguity | low |
| E | Inspector | Duration, Format, Colour, Size, Shot, Where, Used in, Licence, tags, Open in Video + Send to | Duration, Format, Colour, Size, Stored as, No tags +, Play / Add to project / Send to | Same as round 1: the missing fields have no backing data, and Play as the primary action is a Flexible-tier choice | info |
| F | Sidebar places | Projects, Smart collections, Tags, Folders, Captures, Trash | All media + kinds, Favourites, Recently used, Finished exports, Not in a folder, Folders, Protected folders, Collections, Smart collections, Tags, Captures | Projects not demonstrated (#5). Trash and Documents intentionally absent (see MISSING) | low (= #5) |
| G | Themes | n/a | Mirage, Light and HC all readable. Active chips, selection outline, Remove (danger) button and focus/active states are visible in each. HC borders clear | none in the themes I have shots for | info |

## Usability check
| Check | Result |
|---|---|
| Duplicate controls | PASS. Each filter has one control. Selection count appears once |
| Priority tiers | Mostly OK. Primary: filters, search, view, selection actions. Secondary: Sort popover (sort, group, subfolders, size). "Find duplicates…" and the Library-folder maintenance links (change/move/back up/restore) are Advanced/Rare, but they take Primary-tier rows. Move them to a menu or overflow (polish v5) |
| Labels | Mostly clear. Issues: "library ▾" (lowercase, unclear), "include subfolders" vs "subfolders" (D). The search placeholder is cut at 1366 ("Search titles, file n") |
| Registry / Ctrl K | Not visible in the shots. The Library actions are buttons in the view. I did not verify whether Find duplicates, Import files/folder and the selection actions are in the command registry. Not a regression from this fix |
| 1366x768 | Works, nothing clipped except the search placeholder text, but only one full card row is visible with a selection (A, B). A toast ("Imported 5 files.") also covers the Preparation row |
| Keyboard / focus | Not shown in these shots (no focus shot). The round-1 shots showed visible chip focus rings. Not re-verified |
| Menu row / one page selector | PASS. File Edit View Media AI Tools Window Help. Library pill on the left |
| Help text out of the way | PASS. The info paragraph is now behind "i" |

## MISSING items (builder's reason accepted)
- Documents kind: there is no `AssetKind` for documents.
- Trash place: removed copies are not browsable assets.
- Licence field / "licence?" badge: there is no model field for it. Never faked.
- Rating beyond favourite: only favourite is stored.
- Shot date / Where: no backing metadata.
- Projects place shot: the harness cannot seed a project reference (`saveProject` with filePath times out). The feature exists, but there is no visual evidence. Needs a seeding fix in the harness, not a product fix.

## Leftovers for queue-hold (visual polish v5). No fix task queued (review-loop cap)
1. (medium) Shrink the filter/sort chrome toward one strip: dropdown chips like the board, or let Rating sit in the chip row without wrapping. Move "Find duplicates…" to the header actions or an overflow menu so it does not get its own row. Target: at least 2 full card rows at 1366x768 **with a selection**.
2. (low) Fix the harness density check: measure `gridTop` / `fullRowsFit` after selecting a card (the bar is part of the real layout).
3. (low) Make the Preparation + Library folder footer one compact line, or move it into a Library settings popover.
4. (low) Rename or clarify the "library ▾" button (sentence case, clear purpose).
5. (low) Relabel "include subfolders" (import) so it is not confused with the Sort-popover "subfolders" (view).
6. (low) Seed a project reference in the harness and shoot the Projects place.
7. (evidence) Light/HC at 1366x768, a keyboard-focus shot, and the remaining themes (Studio, Hardware, Gray, Pink) for the all-themes gate.

## Commands run
None that changed anything. This is a review only: I read the images and grepped `LibraryView.tsx` and the check script. No product code changed.

Manager: delete — none.

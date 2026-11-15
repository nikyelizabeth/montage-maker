# UIREVIEW-REACH-09-browser-save-to-library
Agent: Claude (independent reviewer)
Result: done
Verdict: **FAIL** (1 medium, 3 low)

Reviewed by Reading: planning/designs/concept/BrowserV5.png and the 4 shots planning/app/shots/reach-09-browser-save-to-library-{mirage,light,hardware,hc}-1366x768.png. The help copy docs/help/browser/images/browser-save-to-library-mirage.png was not re-read separately (same harness output as the mirage shot). Review only; no product code changed, no harness re-run.

## Difference table
| # | Element | Board (BrowserV5) | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Media panel width (the box Save to Library opens) | Side panel content fits the column | Content wider than the 313 px panel in all 4 themes: horizontal scrollbar at the bottom, the "Only part of the video or sound" fieldset, its Precise select and the helper text are cut off at the right edge ("Applies to eve…", "…selected video or sound; photos and GIFs are kept wh…") | Clipped text + horizontal scroll: the exact controls that Save to Library points the user at are partly unreadable at 1366x768 | **medium** |
| 2 | Save to Library button | Filled brand-red CTA, right end of the toolbar, next to the downloads counter | Neutral outlined button with icon, between Media and the icon row; Media is the pink-highlighted one | Visual priority inverted vs the board: the pink primary is Media (active state) while Save to Library looks secondary. Reasonable because the panel is open, but the board intent is a primary CTA | low |
| 3 | Media and Save to Library (duplicate access) | One "Save to Library" button, no separate Media | Both buttons open the same panel; Save to Library only additionally ticks "Add to the Library" | Two adjacent toolbar controls that open the same panel. Builder/owner decision (Media stays visible), accepted as discoverability chrome; a tooltip stating the difference was not checked in shots | low |
| 4 | Empty-Library state | n/a | "Add to the Library" shown checked but greyed, with "There is no Library to add the files to." (amber in dark themes, brown in light) | Honest and readable, but the Save to Library CTA stays enabled and does nothing useful until a Library exists; no action link to create one | low |
| 5 | Downloads / Captures / Bookmarks tab strip, Private Browsing and privacy cards, status bar text | Present on board | Absent | MISSING by builder decision: no tab strip (Captures and Downloads are own boxes: REACH-07/08) | n/a (MISSING, accepted) |
| 6 | Send to project (toolbar button + context menu) | Present | Absent | MISSING: REACH-10, dark by design | n/a (MISSING, accepted) |

## Standing rules and UX checks
- Menu row File Edit View Media AI Tools Window Help present in all shots: OK.
- Themes: mirage, light, hardware, hc all legible; focus ring on the pink Media button visible; hc outlines present. No invisible controls. OK.
- Honest UI: no fake download list; refusal for no Library is shown. OK.
- Registry/Ctrl K: per the report `browser.saveToLibrary` is registered and the harness verified the Ctrl K entry (11/11); not re-verified here.
- Small window: only 1366x768 shot exists; the clipping in #1 is already present there, so smaller windows will be worse.
- Keyboard/focus: not exercisable from stills; relies on the harness result in the builder report.

## Fix queued
planning/queue-b/3614b091a-FIX-REACH-09-browser-save-to-library-review.md (fixes #1; #2/#4 optional, in that file) and review 3614b091b-UIREVIEW-... after it (review-loop cap: this is the last round).

## Manager: delete
None.

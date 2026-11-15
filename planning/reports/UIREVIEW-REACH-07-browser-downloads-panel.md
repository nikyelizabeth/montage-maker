# UIREVIEW-REACH-07 — Browser Downloads panel (after FIX-REACH-07)
Agent: Claude
Result: done
Verdict: **FAIL** (2 medium, 3 low). One fix task queued; no further UIREVIEW (review-loop cap).

Read: BrowserV5.png (Downloads rows, top-right), and the five shots reach-07-browser-downloads-{mirage,light,hardware,hc,focus-esc}-1366x768.png.
Note: BrowserDownloads.tsx renders `<ProgressBar>` for running/queued/paused/done rows, so the missing bar is a styling/layout bug, not missing markup (read from lane-b, commit 4f1d0ee3a).

## Journey status
Downloads box opens as its own side panel with header count badge, "?" help popover, Open Jobs and three seeded rows. Rows are readable and compact, no wrap at 1366x768, in all four themes. Row presentation does not yet match the board.

## Difference table
| Element | Board | App | Difference | Severity |
|---|---|---|---|---|
| Progress bar per row | Visible gradient bar under the name (full for done, partial for running) | No bar visible in any theme shot | Bar not rendered visibly (zero height / no fill colour / hidden by layout); the one thing that tells progress at a glance is missing | **medium** |
| Title / % alignment | Name left, % right-aligned | Name and % centred together ("Wind on dunes.wav 62%") | Row text is centred; alignment does not match board and reads as a heading | **medium** |
| Status line | Left-aligned grey line ("Saved to Library · Sounds › Coast", "18.4 MB of 29.6 MB · 6 s left") | Centred; actions (pause/cancel, open) sit inline right after the text | Left-align the note, push actions to the right edge | low |
| Status dot before name | Coloured dot (green done, pink running) | None | State not colour-coded; Flexible tier | low |
| Pause tooltip (focus-esc shot) | n/a | Tooltip covers the next row's title/% | Tooltip placement over content; acceptable transient, but covers row text | low |
| Help text | None in panel | Behind "?" popover; empty state one-liner only | OK (help-text rule met) | none |
| Panel header | Downloads/Captures/Bookmarks segmented tabs | Own "DOWNLOADS" box + badge + ? + Open Jobs | Flexible; manager decision (own box) | none |
| Themes | Mirage | Mirage, light, hardware, HC all legible; focus ring on Pause visible; no clipped controls | OK | none |
| Keyboard / focus | n/a | Focus ring visible; Esc closes the popover | OK | none |
| Shot hygiene | n/a | Lingering "Search every command…" tooltip over the studio bar in the four theme shots | Harness noise; not product | note |
| Captures, Research board, Send to project, Save to Library button, purple Private note box, studio-bar "Downloads 3" | On board | Not in this panel | MISSING: REACH-08 (Captures/Send-to-project) / Private note intentionally behind "?" | n/a |

UX notes: no duplicate controls; icon-only Pause/Cancel/Open have tooltips; the badge counts in-flight (2) while three rows show, which is fine. The status bar still reads "Video Studio · Untitled" in the Browser page (outside this panel).

## Follow-up
`planning/queue-b/3614b071c-FIX-REACH-07-browser-downloads-review.md` (fixes the two mediums plus the low alignment item). Remaining polish (status dot, tooltip placement) goes to queue-hold.

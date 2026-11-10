# Visual polish v5 note: Player page (from UIREVIEW-FIX-UX-player-real-page-review)

Status: hold
Model: opus
Agents: claude-opus
Id: POLISH-player-page-v5
Lane: A
Size: small
Source review: planning/reports/UIREVIEW-FIX-UX-player-real-page-review.md (verdict PASS; the review-loop cap means no fix task)

## Medium items
1. **Playlist/float item names.** Items started from the Library with Play show "Untitled video" (every playlist row, the bar title, the float title). The same clip added with "Add to queue" shows "clip4.mp4". Cause: Library copies use content-hash file names, and `displayTitle` (src/shared/player.ts:33) replaces them with the kind name when the Library title isn't passed in. Fix: every Library entry point passes the Library title into `PlayerItem.title`.
   Done when: a player check plays 3 Library clips with Play and asserts that the row titles equal the Library titles (clipN.mp4).
2. **Float picture alignment.** In the floating player the picture is left-aligned with a ~30–35 px empty strip on the right (all themes, 1366 and 1440). Center it (or fit it to the float width).
   Done when: a shot of the float shows equal margins left and right of the picture.
3. **Float covers the Library footer link.** At 1366x768 the float covers the Library-folder "change" link (only "c" visible); at 1440 it is half covered. Give the Library page bottom padding while the float is open, or place the float above the footer.
   Done when: harness asserts that the float's rect does not intersect the "change" link at 1366x768 and 1440x900.

## Low (optional)
- Compare A/B in the Player bar as a bordered button (as on the board).
- Duration readout in the secondary (lilac) colour, as on the board.

## Manager decisions already made
See planning/queue/… FIX-UX-player-real-page-review "Manager decisions" (OP-2 float, one placement per command, no "Saved", MISSING items accepted).

# UI plan: changes during build

Companion to `2026-11-03-ui-plan.md` (kept separate so the reviewed plan stays as approved).

## P1 (task 1)
- **Centre away, caps binding (15 item 4).** The item says surplus width goes "to the bottom row". Width cannot move to a row that already spans the whole width, so in `layoutTracks` the width the 40 % caps cannot take stays with the (empty) centre placeholder, which is then a `strip`. The bottom grows only when row 1 is entirely away (thin strip row). Revisit when P2 adds the Preview pop-out and the centre-away case can be seen.
- **Short top row.** When row 1 is under 120 px a side rail becomes a horizontal strip of 160 px in its column (`STRIP_WIDTH`) rather than a 24 px vertical rail.
- **Hidden regions** use the same 24 px `RAIL` (was 30).
- **Detached regions before P2** render a small "X (window)" button that docks back (`AdvancedView.detachedRail`); the full `DetachedRail` (Focus, Dock, section rows) is P2. The old full-height `<Detached/>` is no longer used for regions (still used for sections).

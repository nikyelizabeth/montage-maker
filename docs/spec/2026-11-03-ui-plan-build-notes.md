# UI plan: changes during build

Companion to `2026-11-03-ui-plan.md` (kept separate so the reviewed plan stays as approved).

## P1 (task 1)
- **Centre away, caps binding (15 item 4).** The item says surplus width goes "to the bottom row". Width cannot move to a row that already spans the whole width, so in `layoutTracks` the width the 40 % caps cannot take stays with the (empty) centre placeholder, which is then a `strip`. The bottom grows only when row 1 is entirely away (thin strip row). Revisit when P2 adds the Preview pop-out and the centre-away case can be seen.
- **Short top row.** When row 1 is under 120 px a side rail becomes a horizontal strip of 160 px in its column (`STRIP_WIDTH`) rather than a 24 px vertical rail.
- **Hidden regions** use the same 24 px `RAIL` (was 30).
## P2 (task 2)
- **Preview pop-out and Preview rail not built.** The monitor windows (D3.5) draw one panel's content only; "Crop of final composition" (the whole composition) is not built, so there is no preview replica a Preview window could show, and a second preview renderer is forbidden by the plan. `preview` stays out of `VIEW_READY`, the Preview has no pop-out button, and the centre-away layout case stays unused. Revisit when the full-composition draw exists.
- `DetachedRail` (`components/DetachedRail.tsx`) is used for regions (vertical 24 px rail, or horizontal strip for the bottom and for the short-row `strip` mode) and for detached sections (`row`: a 24 px header-only row replacing the section; the section's own body is not mounted). Focus = new `workspace.focus(key)` (`workspace:focus`, `focusWindow` in `workspaceWindows.ts`: exact-key check, refused while locked, restores a minimised window; editor-only channel by default, test in `windows.test.ts`).
- Scroll memory: `renderer/src/scrollMemory.ts` (`createScrollMemory`), applied to the Library, Preview and Properties region bodies in `AdvancedView`; the Timeline and the sections keep their own state as before.
- The `Detached` block in `PopOut.tsx` is no longer used by `AdvancedView`; it is still used by the other views (kept).
## P3 (task 3)
- Whole-page views (Jobs, Browser) use `DetachedRail` with `banner` (one 24 px line at the top). The Library view has no detach path in `App.tsx`, so it has no banner. The old `Detached` block in `PopOut.tsx` is now unused.

- **Detached regions before P2** render a small "X (window)" button that docks back (`AdvancedView.detachedRail`); the full `DetachedRail` (Focus, Dock, section rows) is P2. The old full-height `<Detached/>` is no longer used for regions (still used for sections).

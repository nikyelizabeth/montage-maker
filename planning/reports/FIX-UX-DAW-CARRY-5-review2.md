# FIX-UX-DAW-CARRY-5-review2 — Music mixer / Piano roll pop-outs after review 2

Agent: claude-opus
Date: 2026-11-09
Result: done

Journey status: Music pop-out journey (Window menu → mixer / piano roll in its own window → edit → Undo/Redo in the pop-out or editor → Dock back) still complete, no regression: carry5-music-popout 30/30, carry5-piano-popout 19/19, carry5-fix-shots 21/21.

## What and why
Fixes the findings of planning/reports/UIREVIEW-DAW-CARRY-5-review2.md (F2 medium; N1, N2, N3 low; U9c evidence).

Touched modules: renderer styles (`src/renderer/src/styles.css`, pop-out section only), `src/renderer/src/components/music/PianoRoll.tsx` (help button placement in its own window), harness `planning/app/checks/carry5-music-popout.mjs`, `carry5-fix-shots.mjs`, help `docs/help/music/view-modes.md`, `piano-roll.md` + 2 images. No src/main, src/shared, native, baseline change.

- **F2 (medium) Master position** — `.view-body > .mixer`: the board shrinks (`flex: 1 1 auto; min-width: 0`), the strip row no longer grows (`flex: 0 1 auto`), wide strips are 132 px (`width: 132px`, shrink to 92 px min) and Master has `margin-left: 0`. Master now sits 8 px after the last strip (same as the board gap), free width stays right of Master. With more strips than fit, the strip row scrolls (it is the scroller) and Master, outside it, stays fully visible at the right. The docked mixer is unchanged (selectors are pop-out only).
- **N1 (low) header button inset** — `html[data-chrome='integrated'] .view-head button` is 24 px tall (`calc(var(--space-8) - 2 * var(--space-2))`, padding-block 0) inside the unchanged 32 px header: 4 px top inset, full borders in Light/HC; applies to all pop-outs incl. the timeline.
- **N2 (low) lone "?"** — in its own window the piano roll renders the help button (`data-testid="piano-help"`, aria-label "Piano roll help", tooltip with the shortcuts) as the last toolbar item, pushed to the right edge; DOM order changed too, so the Tab order matches. Docked piano roll unchanged (help after the label).
- **N3 (low) piano at 150 %** — the pop-out grid's minimum is 216 px (16 px header + 10 × 20 px rows) instead of 160 px; at 150 % in 1100x560 the velocity lane, status and lists go below the fold (the window scrolls) and 10 rows stay visible. At 100 % nothing changes (grid 297 px, 14 rows).
- **U9c keyboard/focus evidence** — carry5-music-popout.mjs presses real Tab keys (CDP Input.dispatchKeyEvent): header Undo → Dock back → mixer top row (All, Tracks, Narrow/wide, ⋯, i) → first strip; every stop has a visible outline. Focused non-muted M = 2 px outer outline (`--focus`), muted unfocused M = accent fill + inset ring, no outline: distinguishable (shot carry5-fix-mixer-focus.png, 3× zoom).

## Tests (real output)
- `npm run typecheck`: clean (no output after `tsc --noEmit`).
- Focused: `node --import ./test/ts-hooks.mjs --test test/detachedParity.test.ts test/dawSurfaces.test.ts test/dawReadability.test.ts test/a11yKeyboard.test.ts test/typographyScale.test.ts test/designCheck.test.ts` → `ℹ tests 35 ℹ pass 35 ℹ fail 0`.
- Full `npm test` (dot reporter): 1 failure, pre-existing and outside Owns (same as baa62900 / previous task):
  `✖ controls: the scan counts raw controls outside ui/ and the committed allowlist is not exceeded — src/renderer/src/components/music/RenderMixDialog.tsx: 6 raw controls, allowed 4`.
- `npm run build`: OK (electron-vite, renderer built).
- Harness (after build):
  - `carry5-music-popout.mjs` **30/30**, incl. `F2 900x600: … gap 8, freeRight 246, rowScrolls false`, `F2 1280x800: … gap 8, freeRight 626`, `F2 900x600 with 16+ strips: strips 16, rowScrolls true, masterVisible true, mixerScrollsX false`, `U9c: Tab walks … ["view-undo","view-dock-back","mixer-filter-all","mixer-filter-tracks","mixer-width","Mixer view options","About controls in the ma","mixer-select"]`, `U9c: focused non-muted M … outline "solid 2px" … muted … "inset"`.
  - `carry5-fix-shots.mjs` **21/21**, incl. mixer Mirage/Light/HC 900x600 `stripGap 8, headH 32, btnInset 4`; piano `help {"name":"Piano roll help","last":true}`; `piano pop-out @150 %: grid keeps at least 10 rows … rows 10, gridTopVisible true`; @125 % rows 10.
  - `carry5-piano-popout.mjs` **19/19**.

## Shots (planning/app/shots/)
carry5-fix-mixer-popout-{mirage,light,hc,125,150,1280x800,16strips}.png, carry5-fix-mixer-focus.png, carry5-fix-piano-popout-{mirage,light,hc,125,150,1100x800}.png, carry5-fix-editor-detached-*-1366.png, carry5-fix-timeline-popout.png, carry5-music-mixer-popout.png, carry5-piano-popout.png. Side-by-side: planning/reports/fidelity/FIX-UX-DAW-CARRY-5-review2-mixer-popout.png (MixerV2 | app 1280x800). Help images: docs/help/music/images/mixer-own-window.png, piano-roll-own-window.png.

## Self-check (MixerV2.png and the shots read)
| Element | Board (MixerV2 / MainV3) | App now | Status |
|---|---|---|---|
| Master position | directly after the last channel, free space right | 8 px after the MIDI strip; 246 px (900) / 626 px (1280) free right of Master | fixed |
| Overflow | — (14 channels fit) | 16 strips at 900x600: strip row scrolls, Master visible at right with its own card | fixed |
| Strip width | equal cards ~80 px | 132 px wide cards (cap kept by task) | as decided |
| Header buttons | inset buttons | Undo/Redo/Dock back 24 px in 32 px bar, full borders in Light (read carry5-fix-mixer-popout-light.png) | fixed |
| Piano "?" | label + help | "?" at the right end of the toolbar, named "Piano roll help" | fixed |
| Piano at 150 % | grid main surface | 10 rows visible under a two-row toolbar; velocity lane below, window scrolls | fixed |
| Focus vs active M | — | outer outline vs fill + inset ring (carry5-fix-mixer-focus.png) | evidence added |
| Row legend column | MainV3 docked legend | not in pop-out | MISSING — out of scope (F4, manager) |
| Keyboard colours / tick ruler | black keys / bar numbers | unchanged | MISSING — out of scope (F8, F9, manager) |
| Buses/VCAs/snapshots/loudness | present | not built | MISSING — out of scope (manager) |

## Codex decisions
- 16-strip probe uses Add group in the pop-out (an allowed music edit); the shot carries the last focused M's outline, which is real state.
- The Tab-walk check starts at the first enabled header button (disabled Undo/Redo are skipped by Tab); the walk is taken after one edit so Undo is part of it.

## Follow-ups
- planning/queue/34541b2-UIREVIEW-DAW-CARRY-5-review3.md (independent review).
- Not queued (out of scope / outside Owns, unchanged from review 2): U5 per-panel dock command (src/shared), F8 Light key inversion, N4 main-window transport wrap at 150 %, qaUi RenderMixDialog raw controls (pre-existing failure).

## Deviations
None from the checkpoints. No MAP regeneration script exists in package.json; module boundaries unchanged (CSS + one JSX placement).

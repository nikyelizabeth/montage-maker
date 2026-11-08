# DAW-UI-polish-c
Agent: Claude
Result: done

## What
- cp1: `.mx-io` and `.mx-band` in `src/renderer/src/styles.css` were `position: sticky` at the bottom of the scrolling mixer, so at 1280x800 @ 200% they covered the M/S/L toggles. They now follow the strip content (no sticky). `planning/app/checks/daw-mixer-polish.mjs` now measures M/S/L against the In/Out row and band and requires them inside the mixer view (`togglesClear`). Before the fix: all three toggles `overlapsIo: true`, `togglesClear: false`. After: all false/true, `togglesClear: true`, `noClipped: true`.
- Trade-off: at scale > 1 the In/Out row and band are below the fold and are reached by scrolling the mixer; the harness checks only that they exist there (unscaled runs still require them in view).
- cp2: deferred. No OFL counter font is in the repo and none was verified for bundling; row added to `planning/roadmap/DEFERRED-FEATURES.md`. No Settings switch added (nothing to switch).

## Tests
- `node --import ./test/ts-hooks.mjs --test test/dawReadability.test.ts`: 2 pass, 0 fail.
- `npm run typecheck`: clean. `npm run build`: ok.
- Harness `daw-mixer-polish.mjs --size 1280x800 --scale 2`: noClipped true, togglesClear true.
- Full `npm test` not run (small CSS change; per rules only before the last commit of a stage).

## Follow-ups
None required. cp2 can be picked up once an OFL font is chosen (see DEFERRED-FEATURES row).

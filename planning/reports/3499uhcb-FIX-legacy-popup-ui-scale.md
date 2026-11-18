# 3499uhcb-FIX-legacy-popup-ui-scale

Agent: claude-opus
Result: done

## Journey status
No journey stage changed. Menu-row menus, their flyouts and legacy right-click menus now open next to what they belong to at 125 % / 150 % UI scale (before: shifted by the zoom, partly outside the window).

## What / why
3499uhc made the shared `ui/` popovers correct under the root-zoom UI scale. The older `components/Popup.tsx` `MenuPanel` (menu row, flyouts, legacy `components/ContextMenu`) and `TitlePrompt`'s `usePlaced` still placed with window-px rects / points / `innerWidth` and wrote them as fixed CSS px, which the root zoom scales a second time.

Touched modules: renderer `components/Popup.tsx` (new exported pure `placeMenuPanel`, used by `MenuPanel.place`), `components/ContextMenu.tsx` (`usePlaced` uses `placeMenuPanel`), `test/popover.test.ts`. `shared/popover.ts` and `usePopoverPlace.ts` unchanged (exports `toCssBox`, `rootZoom` reused).

Codex decision: `TitlePrompt` goes through the same `placeMenuPanel` (anchor = zero-size point box via `toCssBox`) instead of a separate `cssPoint` call, so there is exactly one conversion in the legacy layer (manager decision "one conversion only"). Callers still pass window px.

## cp1 measurement (planning/app/checks/legacy-popup-zoom.mjs, before the fix, 1366x768)
| probe | 100 % | 125 % | 150 % |
|---|---|---|---|
| File menu (anchor button x 416 at 150 %) | inside / near | inside / FAR (x 433 vs 346) | inside / FAR (x 623 vs 416) |
| Edit menu | inside / near | inside / FAR | inside / FAR (x 708 vs 472) |
| Edit > Mixer flyout | inside / near | inside / FAR (x 920 vs row right 736) | OUTSIDE / FAR (x 1501..1801 in a 1366 window) |
| track header right-click | inside / near | inside / FAR (y 485 vs 388) | OUTSIDE / FAR (y 777..833 in a 768 window) |

## After the fix (same check)
| probe | 1366x768 100/125/150 % | 1440x900 100/125/150 % |
|---|---|---|
| File | inside+near x3 (150 %: menu 416,38 under button 416,4-38) | inside+near x3 |
| Edit | inside+near x3 | inside+near x3 |
| Edit > Mixer flyout | inside+near x3 (150 %: flyout x 765 = row right 765, y 304 vs row 310), focus menuitem | inside+near x3 |
| track right-click | inside+near x3 (150 %: menu 132,518 = point 132,518) | inside+near x3 |
100 % numbers identical before and after (File 277,25; Edit 315,25; flyout 510,203; ctx 88,312).

## Tests
- `node --import ./test/ts-hooks.mjs --test test/popover.test.ts`: tests 15, pass 15, fail 0 (new: "legacy menu panel at 150 %: Edit > Mixer flyout and a right-click menu land beside their anchor, inside the window", includes 100 % = unchanged).
- `npm run typecheck`: clean. `npm run build`: ok.
- Full `npm test`: **tests 4698, pass 4692, fail 0, cancelled 0, skipped 6**.
- `npm run docs:map:check` stale -> `npm run docs:map` regenerated (2045 files).

## Self-review (cp3; Size small, no UIREVIEW)
Shots read: `planning/app/shots/legacy-popup-zoom-edit-mixer-150-1366x768.png`, `legacy-popup-zoom-ctx-150-1440x900.png` (also file-150 shots in both sizes).
| element | expected | app | status |
|---|---|---|---|
| Edit menu at 150 % | under the Edit button | directly under Edit, inside | fixed |
| Edit > Mixer flyout at 150 % | beside the Mixer row, first row aligned | right of the Mixer row, "Effects and sends..." level with it, focused | fixed |
| track right-click at 150 % | at the pointer | top-left at the pointer on Audio 1's header | fixed |
| 100 % | unchanged | same coordinates as before | ok |
| menu-row description tooltip overlaps flyout rows while hovering | — | pre-existing (noted in 3499uhc) | not in scope |

## Commits
- 85c707558 cp1-cp3.

## Follow-ups
None.

## Re-promotion 2026-11-18 (claude-opus)
Task re-promoted after it was done. `git merge-base --is-ancestor 85c707558 HEAD` exit 0. Spot check: `test/popover.test.ts` 15/15 pass (incl. "legacy menu panel at 150 %"), `npm run typecheck` clean. No code change; closed as duplicate. Pre-existing dirty `planning/app/shots/fx-editors-cp3-*` (from UIREVIEW re-shoot) left uncommitted.

# 1500b22a-FIX-IMG-retouch-review
Agent: Claude
Result: done

Fixes the three medium findings (and the hint-line low finding) from `UIREVIEW-IMG-retouch`.

## Changes
- `src/renderer/src/ui/ui.css`: inside `.image-edit-panel` the segmented tab row is `width: 100%` and the tabs share the width (`flex: 1 1 0`, smaller side padding, `--font-sm`). Five tabs fit the 300 px panel.
- `src/renderer/src/components/image/imageRetouchUi.tsx`:
  - The overlay now draws in pixel space (measured with a ResizeObserver) instead of a stretched 0..1 viewBox. The radius is a fraction of the longer side, the same as the engine, so the source ring and the in-progress stroke stay round on non-square pictures.
  - Hover shows a brush ring sized from Size, plus a dashed inner ring at radius x Hardness when Hardness is below 95.
  - The two permanent `ui-hint` lines became `title` tooltips (on the source-point button and on the tool select for Spot heal).
- `planning/app/checks/image-retouch-ui.mjs`: new asserts for tab fit with no horizontal scroll, no `.ui-hint` in the tab, and a round hover ring on the 640x480 picture. It also shoots Light and High contrast.

## Evidence
- `npm run typecheck`: clean.
- `npm run build`, then `planning/hw.ps1 check planning/app/checks/image-retouch-ui.mjs`: ALL PASS (21 checks). Key lines:
  - `PASS five tabs fit the panel, no horizontal scrollbar {"tabsRight":1348,"lastRight":1345,"panelRight":1354,"tabsScroll":0,"pageScroll":0}`
  - `PASS hover brush ring exists and is round on a non-square picture {"w":36.86,"h":36.86,"aspect":1.333}`
  - `PASS no permanent hint paragraph in the tab`
- Shots (each Read): `planning/app/shots/image-retouch-mirage-1366x768.png`, `image-retouch-light-1366x768.png`, `image-retouch-hc-1366x768.png`. "Retouch" is fully visible, with no clipping or page scrollbar, in all three.

## Not done / notes
- 1440x900 was not shot; the tab row is width-based (100% of the panel), so it only gets roomier. The one-fix-round cap applies, and the re-review `1500b22b-UIREVIEW-IMG-retouch` is already queued.
- The hover ring is not visible in the shots because the pointer is off the picture there. It is proven by the DOM assert.
- Only the Retouch tab's own hover ring was added; no other Image Studio tab was touched.
- Full `npm test` was not run. Only the renderer UI, one CSS rule and a check script changed, with no shared logic.

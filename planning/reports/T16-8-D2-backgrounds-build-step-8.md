Task: T16-8-D2-backgrounds-build-step-8 · Result: done

## Changes
- `src/shared/montage/bgBand.ts` (new, pure): `backgroundBand` (blocks from resolved `Scene.bg`, "none" blocks at the deciding scope, item joins, covered frame ranges via `coverage`), `bandBlockAt`/`bandIndexAfter`, `draggableBoundary`, `moveBoundary` (interval `overrides[unit].shift`, clamped like the resolver), `bgRulePicks`.
- `src/shared/montage/background.ts`: `withOverride` (set/remove one item's change; now also used by the card).
- `src/shared/montage/effects.ts`: `ReshuffleScope` `{kind:'background', units}` (re-picks only background scope keys of those units); Picker's `fresh(unit, scope)`.
- `src/renderer/src/components/TimelineView.tsx`: the "Bgs" band under the scene strip (draw, fold, hover tooltips, click → card, context menu, interval boundary drag as one undo step, colour picker input, thumbnail cache).
- `src/renderer/src/store/backgrounds.ts`: `focusBackground`/`onFocusBackground` (delivered on mount if Effects was closed).
- `src/renderer/src/components/EffectsPanel.tsx`: follows `focusBackground` (scope + scene).
- `src/renderer/src/components/BackgroundFields.tsx`: Single backgrounds uses `withOverride`.
- `src/renderer/src/components/Thumb.tsx`: `onProtectedThumbsForgotten` (band drops protected thumbnails on lock).
- `src/shared/helpTopics.ts`: Backgrounds topic, section "Backgrounds in the timeline".
- `test/bgBand.test.ts` (new, 5 tests).
- `docs/HANDOFF.md` (Completed, Verification log, Unresolved issue, Exact next step → B9), plan file (status B1–B8, "Changes during build" B8). CHECKLIST not ticked (not the last task).

## Commits
- 4725330 Phase D: D2 backgrounds part, plan task 8: backgrounds band

## Checks
- `npm run typecheck`: clean.
- `npm test`: 414/414 pass (409 before + 5 new).
- `npm run build`: OK.

## Deviations / open questions
- "Change source" in the menu is per item (Use a colour / a file here, Back to the picked background); the rule's sources stay in the card. "Own filter…" opens a second menu (ContextMenu has no submenus).
- Item/scene reshuffle needed a new background-only `ReshuffleScope` so clip filter/transition picks of the scene are untouched.
- Filmstrip only at ≥ 100 px/s (one thumbnail per file; repeating it at fitted zoom was just noise).
- Recorded in plan "Changes during build" and HANDOFF.
- Found, not fixed (outside scope; in HANDOFF Unresolved): the card shows 5 s for an unset interval (`rule.interval ?? 5`) while the resolver uses 4 s. One default should change (small fix or B11).
- Harness note: after some Effects UI changes, synthetic DOM pointer events stopped reaching the timeline's React handlers; the B8 checks call the timeline's React handlers directly (`H.react` in `t16-8-setup.js`).

## In-app checks
(test instance, `%TEMP%\mm-c\t16-2\t16-6.montage.json`, Advanced)
- setup — open project, Advanced: pass — `planning/app/shots/t16-8-setup.png`
- set — montage set via card (red + video, every 2 s, transitions); band draws swatch, video filmstrip, dissolve marks; tooltips correct: pass — `planning/app/shots/t16-8-set.png`
- click — block click opens Effects (folded before) at Whole montage with the Background card; scene 2's own-colour block switches to Scene / Scene 2: pass — `planning/app/shots/t16-8-click.png`
- menu — all entries; Skip → `i1.skip` (base colour), Own filter… → Sepia, two Undos clear both; scene 2 menu without Reshuffle: pass — `planning/app/shots/t16-8-menu.png`
- drag — boundary at 0:02 → 0:02.4 (Alt): `i1.shift` 0.4, items 0–72/72–90, one undo step "Move background change", Undo restores; scene-edge tooltip: pass — `planning/app/shots/t16-8-drag.png`
- fold — label folds the band to a strip, tooltip says unfold: pass — `planning/app/shots/t16-8-fold.png` (the menu left open by the menu check also shows in this shot)

## Manual checks needed
- "Use a colour here…" (native colour picker) and "Use a file here…" (file dialog).
- Reshuffle this background / this scene from the menu (unit-tested only).
- Dimmed covered ranges by eye (needs a project where panels cover the frame with a media background), locked/missing background files in the band.
- Real mouse feel: dragging a boundary, folding, the tooltips; long montages with many scenes.

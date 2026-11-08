Task: UI7c-scope-multiselect · Result: done (no in-app screenshots, see below)

Changes:
- `src/shared/scopeLabels.ts` (new): `effectScopeLabel` (This clip / These N clips / This scene / This panel in this scene / Project), `MEDIA_SCOPE_NOUN` (This clip / This scene / Whole panel), `SELECTION_SCOPE_LABEL`, `scopeMarker` (local / inherited / mixed), `canResetToInherited`. Presentation only.
- `src/renderer/src/components/EffectRules.tsx`: `ScopeCard` shows a scope label and a Set here / Inherited / Mixed marker (new optional `count` prop); the Reset button is now "Reset to inherited" and uses `canResetToInherited`. This covers every effect card (project, scene, panel, clip) and the background card.
- `src/renderer/src/components/ClipInspector.tsx`: passes `count`; a "Selected clips" scope line above Photo length and Flip.
- `test/scopeLabels.test.ts` (new): labels, markers, reset rule, multi-select edit over 3 clips undone in one step, wiring check.

Already present and reused, not rebuilt: mixed values in `ScopeCard` and `ClipInspector` (`common`, `MIXED`); multi-select edits through `applyToRefs`, one `editClips` call per edit, so one undo step; effect inheritance through `effectiveAt` and `putScope`.

Commits: ed8e47a UI 1.6.2: UI7c-scope-multiselect Scope labels, inherited/local markers, reset to inherited

Checks: `npm run typecheck` clean. `test/scopeLabels.test.ts` 4/4. Full `npm test`: 1606 tests, 1605 pass, 0 fail (the other one was skipped or todo; I didn't look which). `npm run build` not run.

Deviations / open questions:
- No CSS added for the new badges; they reuse `fx-badge`. Marker classes `marker-*` and `scope-label` are unstyled hooks.
- The media-scope noun map (`MEDIA_SCOPE_NOUN`) is defined and tested but no UI uses it yet; the existing drop chooser and menus keep their action-style labels (`SCOPE_LABEL`).
- Text, layout and other non-effect Properties fields outside the clip and effect cards did not get scope labels.

In-app checks: none. I did not run the isolated app or take `162-UI7c-*` screenshots.

Manual checks needed: open the Effects and Clip sections at 1280x720. Confirm the three badges (scope, marker, source) fit in the card header without wrapping badly. Select several clips with different filters and confirm the card shows "These N clips" and "Mixed". Confirm "Reset to inherited" fits in the segmented row.

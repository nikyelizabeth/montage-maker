Task: T16-1-D2-backgrounds-build-step-1 · Result: done

Changes:
- `src/shared/montage/background.ts` (new): `BackgroundRule`/`BgSource`/`BgItem`/overrides types; `backgroundTimeline` (scene/interval/clip units, clip-unit min length and tie/transition rules, picks with picking-only hash, sub-scope keys for nested filter/transition/overlay, per-unit overrides incl. interval shift); `bgSourceTime`; `sceneBaseColor`; `coverage`; `usedExtraMedia`/`extraMediaPaths`/`backgroundOnlyMedia`; `normalizeBackgroundRule`/`normalizeBackgrounds` (non-mutating; orphan overrides dropped).
- `src/shared/montage/effects.ts`: `background` category (project default off), `scopeKey` accepts sub-keys, `Picker.pick(…, hashOf)`, resolver called from `resolveEffects` (resolved `Scene.bg`), `usesPicks` and `reshuffleTest` know background units, `effectiveAt` skips panel/clip for backgrounds.
- `src/shared/montage/model.ts`: `TitleCard.template?`/`owner?`, `Scene.fixed?`, resolved-only `Scene.bg?`, `isInserted`.
- `src/shared/types.ts`: `Project.requires?`; `layerMedia` doc = overlays and backgrounds.
- `src/shared/montage/migrate.ts`: `KNOWN_FEATURES`, `newerFileReason`; `requires` kept; a newer file's arrangement kept instead of regenerated; backgrounds normalized; v3 upgrade doesn't add a background key.
- `src/shared/montage/edit.ts`: `settleEdits` respects `Scene.fixed`.
- `src/shared/montage/generate.ts`: `withoutFiles` drops background-only files.
- `src/main/render.ts`: `lookFor`/`sceneGraphRaw` use `sceneBaseColor`; `sceneKeyOf` adds `['base', c]` only when it differs from the old colour.
- `src/main/overlays.ts`: `overlayPaths` = shown overlays + background files (→ `checkInputs`, estimate signatures).
- `src/main/index.ts`: `project:save` refuses to write over a newer / unknown-`requires` file.
- `src/renderer/src/preview/engine.ts`: `paint` colour via `sceneBaseColor` (solo + scene joins).
- `src/renderer/src/store/layers.ts`: `editLayers` keeps files backgrounds use.
- `src/renderer/src/components/EffectsPanel.tsx`: title/help entries for the new category (no card shown yet).
- `test/background.test.ts` (new, 14 tests).
- `docs/HANDOFF.md` (Completed, Verification log, Unresolved issues, Exact next step → B2), plan file (Status, "Changes during build"). CHECKLIST not ticked (not the last task).

Commits: 3995112 Phase D: D2 backgrounds part, plan task 1: background model and resolver

Checks: `npm run typecheck` clean; `npm test` 384/384 pass (14 new in `test/background.test.ts`), no failures; `npm run build` ok.

Deviations / open questions:
- HANDOFF's "Exact next step" said §23; TASK and the plan place this part before §23, so I treated the plan as next and updated HANDOFF accordingly.
- §9 had no recorded answers; built with the recommended defaults (v4 + `requires`, per-scene default unit, in-step pause). Recorded in the plan's Status line.
- Resolver runs inside `resolveEffects` with its Picker (result on resolved `Scene.bg`) instead of a separate `(project, arrangement, batch)` function — gets saved picks, stale handling, batches, Reshuffle and memoisation for free. Added `BgItem.scope`/`u0`, `BackgroundRule.minLength`; interval shift clamped to < half an interval. Noted in the plan's "Changes during build".
- Inserted scenes use only their own scene rule; without one they show `card.color` (identical title cards). B7 needs a marker for new scenes meant to inherit the project background (§4.1 vs §1.2 tension).
- Unknown media source ids are kept (resolve to base colour) rather than rewritten, so saved picks don't go stale.
- Newer-file guard: refusal is in main `project:save`; no read-only indicator in the window yet (UI, B6).
- Reshuffling one scene doesn't re-pick interval units (montage-level); whole-montage Reshuffle does.
- Equal export keys are proven through `sceneBaseColor` equality in unit tests; `main/render.ts` can't be imported by the test runner, so the keys themselves weren't hashed in a test.

In-app checks:
- t16-1-probe (state of the test project): info, `planning/app/shots/t16-1-probe.png`
- t16-1-card-colour — Insert title card #3366cc: resolved scene has one colour item #3366cc, canvas pixel #3366cc: pass, `planning/app/shots/t16-1-card-colour.png`
- t16-1-undo — Undo removes the card; remaining scene has no background items: pass, `planning/app/shots/t16-1-undo.png`

Manual checks needed:
- None that B1 makes visible (no UI). Optional: open a copy of a file edited to `"version": 5` (or with `"requires": ["x"]`) and press Save — expect the "can't be saved over … save under another name" error; Save As to a new name works.

Task: T15-D2-backgrounds-scenes-and-stretch-design · Result: done

## Changes
- `planning/designs/d2-backgrounds-plan.md`: the plan (working copy, gitignored).
- `docs/spec/2026-11-01-d2-backgrounds-plan.md`: the same plan, committed. It covers the model, export, preview, free-form scenes, timeline/stretch, mixer/estimator/help/protection, tasks B1–B11, risks, 8 open questions with recommended defaults, and the senior review (§10).
- `docs/CHECKLIST.md`: under D2, before §23: `- [ ] Backgrounds, free-form scenes, timeline stretching (plan: spec/2026-11-01-d2-backgrounds-plan.md)`.
- No source code changes. HANDOFF not touched, because the task doesn't complete a stage step.

## Commits
- `91eab6e` Docs: D2 backgrounds, free-form scenes and timeline stretching plan (senior-reviewed)

## Checks
- `npm run typecheck`: clean.
- `npm test`: 370 tests, 370 pass, 0 fail.

## Agent findings (senior-engineer, once)
Verdict: proceed with changes. All 4 blockers are folded into the plan:
1. Background files kept in `Project.layerMedia` would be lost or skipped in several places:
   - `editLayers` (`store/layers.ts:45`) deletes them.
   - `overlayPaths` (`main/overlays.ts:434`) skips them, and with it `checkInputs` and the estimator signatures, so a changed file leaves a stale cache.
   - `withoutFiles` ignores `layerMedia` entirely.
   - Fix: one shared `usedExtraMedia(project)`.
2. The Picker hashes the whole rule, so any background setting change (sound, fit, an override) would reshuffle a set. Fix: hash only the picking fields, and give nested rules their own sub-scope keys.
3. The first draft's show-through design (black padding + x264 mask lanes + premultiplied overlay) is wrong in limited-range yuv420p (alpha 16–235, Y=16 black). Replaced by **background-slice padding**: contain segments are padded with the cropped background itself, which is exact for crossfades and shaped joins and needs no alpha. A timing spike at 16/64 panels comes first; in-graph full-range masks are the fallback.
4. The segment padding colour (`lookFor`: `s.background`) and the scene/preview colour (`card.color ?? s.background`) disagree. Fix: one `sceneBaseColor`.

Recommendations accepted (none deferred):
- Export doesn't skip covered ranges in v1; only the preview pauses.
- The resolver always walks the whole montage.
- Clip-change units get a minimum item length.
- `continueLane` is computed once per drag and extracted from the generator.
- Stretch undo re-applies the edit to the whole arrangement snapshot.
- Roll semantics defined (the next scene's offset and texts).
- Orphan overrides are cleaned up; `requires` is added in `normalizeProject`.
- Inserted scenes also write a `card.color` fallback.
- Documented: 1.2 limitations and the strict-mode preview limit.

## Deviations / open questions
- **Deviation: no format version bump.** I checked `git show v1.2.0:src/shared/montage/migrate.ts`: stable 1.2.0 sends any version other than 3 or 4 to `generateArrangement`. A v5 file would silently lose all edits in 1.2, which would then overwrite it without a backup (`isLegacyProject` only backs up v < 4). The plan therefore stays on v4 with additive fields, keeps `card` as the persisted marker of inserted scenes, and adds a `requires` + newer-version guard for future versions. This is Q2 for the product owner.
- Known downgrade limit: editing overlays in 1.2 drops background files from `layerMedia`.
- Open questions in plan §9, with recommended defaults:
  1. Pause when covered: invisible, resuming in step with the timeline (recommended) vs a visible "hold my place".
  2. Stay on v4.
  3. Stretched scenes draw more media by default.
  4. Blur letterbox wins over show-through.
  5. Music stays put on ripple.
  6. No extending music past its source.
  7. No free-floating background items now.
  8. Sets switch per scene by default.

## In-app checks
none (design-only task)

## Manual checks needed
- Product owner: approve the plan and answer §9 before B1 is queued.

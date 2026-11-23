# shared/variations

Linked variations (VAR-core, 1.8.4). A variation is an **overlay** on the master project, not a copy. Spec: `docs/spec/linked-variations.md`.

**Public interface**
- `model.ts`: `VariationsBlock`, `VariationOverlay`, `ItemOverride`, `itemKey`, `collectItems`, `cleanVariations`, `createVariation`, `deleteVariation`, `setActiveVariation`, `updateOverlay`, `overrideItem`, `revertItem`, `excludeItem`, `propagate`, `resolveConflict`, `remapOverrideKeys`, `VARIATIONS_FEATURE`.
- `resolve.ts`: `resolveVariation(master, overlay, opts)`, `pinResolved`, `isEffectiveSafeFromRegenerate`.
- `exportPreset.ts` (VAR-export-recipes): `presetFor` (missing goal ref falls back to master with a notice), `planVariationBatch` (one pinned job plan per selected variation, `<base> - <variation>` stems, missing mix fails closed), `geometryOf` (frame/duration/crop for preview-export parity).
- `templates.ts`: `applyTemplate` builds the five named recipes as ordinary overlays. `reframeProvider.ts`: `ReframeProvider`/`HighlightSelector` hooks + `manualReframe` (per-clip `aspectFocus` overrides, focus 0..1); `reframeModes()` lists manual only until a provider registers. `slots.ts`: `TemplateSlot`/`LanguageSlot` (seconds, lengths > 0).
- Persistence lives in `src/main/variations.ts` (`projectWithVariations`, `saveVariations`), which only calls a caller-supplied sealed atomic writer.

**Allowed dependencies:** `shared/conflicts`, type-only `shared/montage/model` and `shared/types`. Never Electron, React, fs, clock or random (callers pass ids). `shared/montage/migrate.ts` depends on this package (explicit `variations` copy + `requires` stamp), not the reverse.

**Invariants**
- Stored in the same sealed project file as optional `Project.variations`; absent until a variation exists; `PROJECT_VERSION` stays 4; opening an old file never writes the field.
- Item key = `clip:<id>` / `text:<id>` / `layer:<id>` using existing ids; v1 covers the main arrangement only.
- Resolver output is ephemeral (`variations` removed, arrangement `edited: true` so regenerate never rebuilds it); export pins it into the job at enqueue. Same input gives byte-identical JSON.
- Mix and export-preset refs are references and fail closed when missing.
- Master changes never overwrite overrides: they raise conflicts (shared `conflicts` model); resolving is an explicit op; the caller keeps the previous block for undo.
- Bounds: `MAX_VARIATIONS` 32, `MAX_OVERRIDES` 5000 per overlay (entries are per overridden item, so size scales with edits, not project size), `MAX_EXCLUDED` 20000, `MAX_CONFLICTS` 2000.
- Known gap (deferred): cross-panel move/split re-id clips, so overrides need `remapOverrideKeys` called from that edit path (not wired in this task).

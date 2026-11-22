# Linked variations (PF2-7) — written design

**Release:** 1.8.4  
**Companion report:** `planning/reports/VAR-contract.md`  
**Also covers (same review):** `docs/spec/project-branching.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** proposed `4964-VAR-design-model`, draft `496002-PF27-audit`, binding from `planning/replan/proposed-tasks/1.8.4/00-overview.md`

## Goal

One **master** production plus derived **variations** (YouTube 16:9, TikTok/Reels 9:16, lyric video, 1:1 teaser, clean version, custom) that share sources and selected edits. Master changes propagate; intentional overrides are preserved. Variation-specific export presets **reference** the existing export goal/format system — never a second preset engine.

## Model (overlay, not copy)

A variation stores an **overlay** on the master:

| Overlay field | Meaning |
|---|---|
| `id`, `name`, `kind` | Stable id; display name; kind as data (`youtube-16x9`, `vertical-9x16`, `square-1x1-teaser`, `lyric-video`, `clean-version`, `custom`) |
| Canvas / aspect | Target frame (feeds manual reframe) |
| Clip subset / exclusions | Which master items appear; clean-version exclusions |
| Per-item flags | `inherit` \| `override` per stable item id |
| Optional slots | Text / captions / lyrics / graphics (hooks for language later) |
| Audio mix choice | **Reference** to an existing mix id — fail closed if missing |
| Export preset ref | **Reference** into `exportGoals` / `exportFormats` — fail closed if missing |
| Conflicts | Pending conflict records (shared model) |

**Sources** are shared by **reference**; originals are never modified; media is never duplicated for a variation.

**v1 scope:** overlay applies to the **main arrangement** only. Extra `sequences` stay untouched this cut (may defer per-sequence variations).

## Resolver (one for preview and export)

```
resolveVariation(master, overlay) -> effectiveProject
```

- Pure shared function (no Electron/React).
- Used by **preview** and **export** — same effective project shape.
- Output is **ephemeral**: never written back as the canonical project.
- Canonical store = master + overlays; edits go through the existing project `edit()` path (view patches rewrite onto canonical, same pattern as sequence view).
- **Export pin:** at job enqueue, pin the resolved project into `job.project` so resume does not re-resolve against a later master.
- Effective projects used for preview/export must **fail** `needsRegenerate` so `generateArrangement` / batch paths do not rebuild away a clip subset. Batch export must not call `generateArrangement` over a variation.

## Persistence (additive; explicit, not generic unknown)

| Rule | Detail |
|---|---|
| Where | Optional top-level field(s) inside the **same** encrypted project file |
| Seal | Via existing `sealProject` / `openEnvelope` (`projectFile.ts`) for protected domains |
| Migrate | `normalizeProject` (`migrate.ts`) **must copy** the variations field explicitly (it rebuilds a fixed object and drops unknown top-level keys today) |
| Requires | Stamp a feature id in `KNOWN_FEATURES` + `deriveRequires` so older builds open **read-only** via `newerFileReason` |
| Version | Do **not** bump `PROJECT_VERSION` for this cut |
| Absent until used | Leave the key absent until the user creates a variation (untouched v4 files stay byte-stable) |
| Open old files | Never write the field into old files on open (that would be a G-MIGRATE conversion) |
| Never | Delete/overwrite an existing project file, sealed version, or key material |

## Propagation and conflicts

1. Inherited items follow the master.
2. Overridden items keep the override.
3. Removed master item drops from the variation unless overridden.
4. Master change to an overridden item → **conflict** (shared `src/shared/conflicts/`).
5. Resolutions are **explicit undoable ops** (never auto-overwrite).
6. Override keys must follow existing id remaps (`freshId` / `copyPicks` in edit paths). Trim keeps ids; cross-panel move/split do not — do not change clip-id rules in VAR-core; orphaned override keys are a deferred risk until a remap hook exists.

## Stable identity

Clip/track ids that survive trim/move/ripple under **current** edit rules are the merge/override keys. Do not invent a parallel identity system. Document AssetLink / DerivedInfo (`documents/model.ts`) is **pattern inspiration only** — not the variation store.

## Hooks (interfaces only — not shipped features)

| Interface | Later map row | UI this cut |
|---|---|---|
| `ReframeProvider` | smart reframe (models + consent) | Manual / centre crop only |
| `HighlightSelector` | 1.8.13 short-form tools | User highlight marks + length cap |
| `VariationSlots` | 1.8.11 language versions | Slot shapes only; no swap UX |

Dummy providers may exist in **tests** only. UI must not advertise fake AI providers.

## Operation / undo / audit

- Variation create/switch/delete/resolveConflict are undoable steps via the existing edit/history path.
- `history.ts` is session metadata only (not the persistence store).
- Ops audit: operation names/counts only — no caption text, paths, or variation contents.
- Lock or kill mid-write: leave the project loadable/unchanged (atomic sealed save only).

## Protected / decoy / RT

- Overlays, conflicts, thumbnails, previews, temps stay encrypted per profile; never plaintext disk or shared cache; no cross-profile equality oracle.
- Nothing new in `docs/automation/exposed-commands.json`; decoy reaches no new channels.
- Real-time audio thread never waits; video-only projects never start the audio service.

## Modules — reuse / extend / new

| Module | Verdict |
|---|---|
| `src/main/storage.ts` + `snapshots.ts` + `snapshotTypes.ts` | **reuse** (branch/variation safety copies — not the variation DB) |
| `src/shared/history.ts` | **reuse** (session undo metadata) |
| `src/shared/montage/model.ts` + project edit path | **extend** (stable ids; main arrangement only) |
| `src/shared/montage/migrate.ts` | **extend** (explicit field copy + `KNOWN_FEATURES` / `deriveRequires`) |
| `src/main/projectFile.ts` | **reuse** (seal/open) |
| `src/shared/exportFormats.ts` / `exportGoals.ts` | **reuse** (preset refs) |
| `src/shared/commands.ts` / `menuModel.ts` | **extend** (`variation.*` registrations) |
| `src/main/opsAudit.ts` | **reuse** |
| `src/shared/documents/model.ts` AssetLink | **pattern only** — do not wire as PF2-7 store |
| CHECKLIST A4 “overlay inheritance” | **not PF2-7** — leave alone |
| `src/shared/variations/` | **new** (model, resolve, store types, export preset refs, templates, hooks) |
| `src/shared/conflicts/` | **new** (shared with BRANCH-*) |
| `src/main/variations.ts` | **new** (persistence via existing seals only) |

## Acceptance owned by downstream Ids

| Acceptance | Owner Id |
|---|---|
| Overlay types, resolver, sealed store, propagate, shared conflicts | **VAR-core** |
| Switcher, inherit badges, conflict UI | **VAR-UI-manager** |
| Five recipes, export all, manual reframe, hooks | **VAR-export-recipes** |
| Help + J1 stage 7 tutorial honesty | **VAR-help-tutorials** |
| Smart reframe / short-form auto / language UX | **90-DEFERRED** / later map rows |

## Senior-engineer review (once, 2026-11-22)

**Verdict:** approve-with-changes (covers linked-variations **and** project-branching).  
**Agent:** Cursor (lane B); reviewer model: grok (Sonnet weekly usage exhausted for Task tool).

### Accepted findings (binding for VAR-core)

1. Explicit `normalizeProject` passthrough + `KNOWN_FEATURES` / `deriveRequires` stamp; no `PROJECT_VERSION` bump; no write-on-open of the new field.
2. Resolver output ephemeral; pin at export enqueue; gate `needsRegenerate` / batch regenerate for variations.
3. Override keys follow existing id remaps; audio-mix and export preset are references (fail closed).
4. Conflicts sealed in the project; bounded; one undo step; nothing new in exposed-commands.json.
5. v1 overlay = main arrangement only.

### Deferred risks (HANDOFF at activation / VAR-core)

- Queued export pinned at enqueue; later master edits do not change that job.
- Cross-panel move/split may orphan override keys until a remap hook exists.
- Per-sequence variations, music/plugin three-way, delta compression deferred.

### Manager decisions

| Decision | Review |
|---|---|
| Overlay not copy | **Accept** |
| Additive optional fields only | **Accept** (explicit field + requires, not generic unknown passthrough) |
| One preview/export resolver | **Accept** (ephemeral; before regenerate) |
| Shared conflict model under `src/shared/conflicts/` | **Accept** |
| Variations follow active branch | **Accept** (see project-branching spec) |
| Hooks only for reframe / short-form / language | **Accept** |
| AssetLink pattern only | **Accept** |

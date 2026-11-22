# DME delivery (roles + stems + manifest) — written design

**Release:** 1.8.9  
**Companion report:** `planning/reports/POST-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Owner task:** POST-delivery (`2400a14`) — DME half  
**Folded:** drafts `516016–516017`; queue-hold `5177-DME-map` / `5178-DME-delivery`

## Goal

Ship **DME delivery**: validate/extend the existing Dialogue/Music/Effects role map and add a **delivery manifest** on top of shipped DME stem render. Never rebuild the DME taxonomy.

## Already ships (reuse — extend only)

| Piece | Paths / symbols |
|---|---|
| Role taxonomy | `src/shared/music/dmeRoles.ts` `DmeRole`, `dmeRoleOf`, `groupByDmeRole`, `setDmeRole`, `parseDmeRole` |
| Stem plan | `src/shared/audioRender.ts` `planStems` / `StemMode: 'dme'`; `stemsKey.ts`; `stemVariants.ts` |
| Jobs | `src/main/audioRender.ts` `AudioRenderJobs` |
| Help | `docs/help/.../dme-stems.md` (exists; lane B help may note) |
| Reports | `planning/reports/R12b-dme.md` |

**Partial:** DME roles + stem render yes; **delivery manifest** no (RenderMixDialog historically said stems come later — audit at implement time).

## Missing for this cut

| Gap | Notes |
|---|---|
| Delivery manifest | New `src/shared/music/dmeDelivery.ts`: file list, role, hash/version, loudness notes as available |
| UI | New `DmeDelivery*.tsx` and/or RenderMixDialog delivery extensions |
| Map validation | Prove `dmeRoles` assignment covers delivery tracks; extend only if gaps — never a second taxonomy |

## Model

```
dmeDelivery.ts — manifest plan + write
dmeRoles.ts    — validate/extend only
audioRender.ts (shared + main) — delivery manifest hooks only
DmeDelivery* / RenderMixDialog extensions — new/extend
commands.ts — delivery entries; nothing in exposed-commands.json
```

| Rule | Detail |
|---|---|
| Taxonomy | Keep Dialogue / Music / Effects — never fork |
| Manifest placement | Manifest is a **delivery artifact**, not stuffed into `stemsKey` / `recipeHash` |
| Protected | Manifest + stems for protected projects use sealed export (`privateJobDir` / sealed write); never shared-cache plaintext |
| RT | Render/jobs off audio thread; never block RT |
| Cue sheets | Same POST-delivery task; see [audio-post-cue-sheets.md](audio-post-cue-sheets.md) |

## Persistence

Additive optional delivery metadata; no destructive migration of existing stem keys.

## Explicit non-goals

- Rebuilding DME roles.
- CD cue sheets (`cdMaster.ts`).
- Immersive / Atmos delivery profiles (1.8.8 track).
- ADR/Foley/SFX/conform/spectral primary UI.

## Tests (downstream POST-delivery)

- `test/dmeDelivery*.test.ts`; existing `dmeRoles.test.ts` / `dmeStemsNative` / audioStems stay green.
- Typecheck; `qaUi` if UI ships.

## senior-engineer amends (accepted)

- Sealed protected export sink; do not embed manifest in stemsKey/recipeHash.

## Downstream owner

**POST-delivery** (`2400a14`, lane A).

# Dialogue conform (picture-change) — written design

**Release:** 1.8.9  
**Companion report:** `planning/reports/POST-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Owner task:** POST-conform (`2400a13`)  
**Folded:** drafts `516012–516013`; queue-hold `5173-conform-plan` / `5174-conform-apply`

## Goal

Ship **dialogue conform after picture changes**: plan + apply an additive picture-change map so dialogue edits follow the new cut. This is **not** CF-conform (Library offline→online ingest, 1.8.2) and **not** frame-rate / slow-mo conform (`montage/conform.ts`).

## Three “conform” surfaces (keep separate)

| Feature | What it does | Paths | Owner |
|---|---|---|---|
| **CF-conform** | Library offline → online media match | `src/shared/ingest/conform.ts` `planConform`; `ConformDialog.tsx`; reports `CF-conform.md` | **must-not-touch** this task |
| **Frame-rate conform** | Slow-mo / rate remap | `src/shared/montage/conform.ts` `conformSpeed` / `conformChange` | unrelated |
| **Dialogue conform (this)** | Picture-change map for dialogue | **new** `dialogueConform.ts` + `DialogueConform*.tsx` | POST-conform |

## Already ships (reuse)

| Piece | Paths / symbols |
|---|---|
| Timebase | `timebase.ts` — only clock for map anchors |
| Markers / clips | Existing montage identity for ranges |
| Undo / operations | Existing music/montage operation paths |

## Missing for this cut

| Gap | Notes |
|---|---|
| Picture-change map | New `src/shared/music/dialogueConform.ts`: supported cut/insert/delete ranges; clear reject for unsupported exotic EDLs |
| Plan + apply UI | New `DialogueConform*.tsx` — **never** edit `ConformDialog.tsx` |
| Undoable apply | One undo; sources never modified; derived keeps recipe |

## Model

```
dialogueConform.ts — plan / apply / refuse
model.ts           — additive picture-change map fields only
DialogueConform*.tsx — new (not ConformDialog)
commands.ts        — dialogue-conform entries; nothing in exposed-commands.json
```

| Rule | Detail |
|---|---|
| CF-conform | Remains a separate 1.8.2 feature; do not claim it is dialogue conform |
| Import fence | `dialogueConform.ts` must **not** import `ingest/conform.ts` or edit `ConformDialog.tsx` |
| Stretch backends | Only already-reviewed proprietary-safe backends; no GPL Rubber Band |
| Hostile / exotic formats | Clear reject this cut; deepen in 1.8.9b (90-DEFERRED) |
| Protected | Map + temps sealed; no plaintext |
| RT | Conform plan/apply off audio thread; never block RT |
| Project format | Optional `validateSection` fields; empty omitted; `MUSIC_VERSION` stays **1** |

## Persistence

Additive optional fields; unknown retained; no destructive migration.

## Explicit non-goals

- Changing CF-conform or ingest conform behaviour.
- Frame-rate conform redesign.
- Hostile EDL depth / exotic picture maps (deferred).
- ADR/Foley/SFX/delivery/spectral primary UI.

## Tests (downstream POST-conform)

- `test/dialogueConform*.test.ts` — plan/apply/refuse/undo/additive load.
- Existing `ingest-conform*.test.ts` / CF-conform tests **must stay green**.
- Typecheck; `qaUi` if UI ships.

## senior-engineer amends (accepted)

- Hard fence: no import of ingest conform; no ConformDialog edits.

## Downstream owner

**POST-conform** (`2400a13`, lane A).

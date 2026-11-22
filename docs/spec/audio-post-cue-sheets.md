# Post cue sheets (sound-design / music) — written design

**Release:** 1.8.9  
**Companion report:** `planning/reports/POST-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Owner task:** POST-delivery (`2400a14`) — cue-sheet half  
**Folded:** drafts `516014–516015`; queue-hold cue-sheet-data-parked / `5176-cue-sheet-export`

## Goal

Ship **post-production cue sheets** (sound-design and music): structured cue data + CSV/text export with formula-injection escaping. This is **not** the CD Red Book cue sheet in `cdMaster.ts`.

## Already ships (do not confuse)

| Piece | Paths / symbols | Relation |
|---|---|---|
| CD cue sheet | `src/shared/music/cdMaster.ts` `cueSheet` / `parseCueSheet` | **Unrelated** CD mastering — must-not-touch |
| Marker CSV | `markers.ts` `markersCsv` with formula escaping | **Reuse escaping patterns** |
| Markers | Point/range identity | Optional source for cue rows |

## Missing for this cut

| Gap | Notes |
|---|---|
| Cue-sheet data model | New `src/shared/music/postCueSheet.ts`: cue id, title, in/out, character/source, licence/attribution fields |
| Export | CSV/text with spreadsheet formula escaping (same discipline as markers) |
| UI | New `PostCueSheet*.tsx` |
| Honesty | Never invent legal certainty in rights fields |

## Model

```
postCueSheet.ts — data + export helpers
PostCueSheet*.tsx — new UI
commands.ts — cue-sheet entries; nothing in exposed-commands.json
cdMaster.ts — must-not-touch
```

| Rule | Detail |
|---|---|
| Escaping | Formula-injection escaping on every export cell |
| Licence fields | Attribution + known licence only; blank when unknown |
| Protected export | Protected projects: cue-sheet CSV via **sealed export path** (`privateJobDir` / sealed write) — never plain CSV to shared cache; plain CSV only for unprotected projects |
| CD | Never overload Red Book cue sheet |

## Explicit non-goals

- DDP / CD mastering changes.
- Marketplace SFX rights automation.
- DME delivery manifest (see [audio-post-dme-delivery.md](audio-post-dme-delivery.md) — same POST-delivery task).

## Tests (downstream POST-delivery)

- `test/postCueSheet*.test.ts` — parse, escape, export, additive load.
- Typecheck; `qaUi` if UI ships.

## senior-engineer amends (accepted)

- Protected cue-sheet export uses sealed sink; plain CSV only when unprotected.

## Downstream owner

**POST-delivery** (`2400a14`, lane A) — owns cue sheets + DME delivery together.

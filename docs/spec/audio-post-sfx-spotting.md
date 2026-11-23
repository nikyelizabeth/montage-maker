# SFX spotting (markers → Library place) — written design

**Release:** 1.8.9  
**Companion report:** `planning/reports/POST-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Owner task:** POST-SFX (`2400a12`)  
**Folded:** drafts `516010–516011`; queue-hold `5171-SFX-search` / `5172-SFX-place`

## Goal

Ship **SFX spotting**: from picture markers to Library search and placement on the timeline. **Reuse** existing Library search index and markers — never a second search store. Content is **permissive or user-owned only**; online search is **opt-in**.

## Already ships (reuse)

| Piece | Paths / symbols |
|---|---|
| Markers | `src/shared/montage/markers.ts` `Marker`, `cleanMarkers`, CSV/text with formula escaping |
| Library query | `src/shared/library.ts` `queryAssets` / `DEFAULT_QUERY` |
| Library service | `src/main/library/service.ts` (+ `suggestions.ts` / embedder search) |
| DME name tags | `dmeRoles.ts` `sfx` → effects role (not spotting) |

## Missing for this cut

| Gap | Notes |
|---|---|
| Spotting model | New `src/shared/music/sfxSpotting.ts`: marker→candidate→placement links; licence/attribution fields |
| Search filters | Extend Library filters for SFX metadata — **never** a second index |
| Place UI | New `SfxSpotting*.tsx` and/or Library spotting hooks |
| Licence gate | Refuse unknown/commercial packs without clear permissive or user-owned provenance |

## Model

```
sfxSpotting.ts — links + placement plan
markers.ts     — extend only for spotting link ids
library/service — search filters only
SfxSpotting*.tsx — new UI
commands.ts    — spotting entries; nothing in exposed-commands.json
```

| Rule | Detail |
|---|---|
| Content | Permissive **or** user-owned only; refuse unknown/commercial licences; no purchases; no auto-download packs |
| Online search | **Opt-in** only; default off; **default-deny** while decoy or locked |
| Upload | Opt-in search must **not** upload protected marker or cue text; must **not** store preview audio unprotected |
| Marketplace | Deferred (DEFERRED-FEATURES / 90-DEFERRED) |
| Protected | Spotting temps for protected projects stay sealed |
| Licence/GPL | No GPL/AGPL (including FFTW / Rubber Band) |
| Formula escaping | Cue/export paths keep spreadsheet-injection escaping from markers |

## Explicit non-goals

- Third-party SFX marketplace / commercial bundles.
- Game Audio SFX variations (different map row).
- ADR/Foley record paths.
- CF-conform or dialogue conform.

## Patent / licence note

No patent-checklist spectral/SFX marketplace entries; keep licence/attribution honest — never invent legal certainty. Record any new deps in DEPENDENCIES.md.

## Tests (downstream POST-SFX)

- `test/sfxSpotting*.test.ts` — link parse, licence refuse, place undo.
- Existing library/search/markers tests stay green.
- Typecheck; `qaUi` if UI ships.

## senior-engineer amends (accepted)

- Default-deny search while decoy/locked; no protected text upload; no GPL FFT backends.

## Downstream owner

**POST-SFX** (`2400a12`, lane A).

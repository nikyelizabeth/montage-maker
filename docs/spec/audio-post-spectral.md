# Spectral repair — written design

**Release:** 1.8.9  
**Companion report:** `planning/reports/POST-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Owner task:** POST-spectral (`2400a15`)  
**Folded:** drafts spectral-engine + `5180-spectral-ui`; queue-hold spectral-engine-waiting

## Goal

Ship **spectral repair** (NF-7): a CPU/owned first-slice engine + UI to select and attenuate/replace short spectral regions (clicks, hum bands) with undoable recipes. No GPL spectral libraries; GPU/vendor SDK packs deferred.

## Already ships (related, not a product editor)

| Piece | Paths / symbols | Relation |
|---|---|---|
| Analysis “spectral” flux | `musicDetect.ts` / stretch corpus benches | Detection/analysis only — **not** a spectrogram editor |
| Timebase / stretch | Reviewed proprietary-safe stretch backends | May feed repair offline; no Rubber Band GPL |

## Missing for this cut

| Gap | Notes |
|---|---|
| Repair model | New `src/shared/music/spectralRepair.ts`: region, recipe, source hash/version |
| Job boundary | Repair is a **main-process offline job** — not an audio-service disk/key holder |
| Native DSP | Optional pure compute helpers only if needed; **no** profile keys, **no** file I/O, **no** RT callback work in audio-service |
| UI | New `SpectralRepair*.tsx` — spectrogram view + region edit |
| Persistence | Additive spectral recipe fields on model |

## Model

```
spectralRepair.ts — parse/validate recipes; main-process offline job plan
native helpers    — optional pure compute only; never keys/disk/RT; never GPL
model.ts          — additive recipe fields only
SpectralRepair*.tsx — new UI
commands.ts       — spectral entries; nothing in exposed-commands.json
```

| Rule | Detail |
|---|---|
| RT | **Never** run heavy spectral work on the audio thread; audio-service callback cannot alloc/lock/IPC/disk |
| Job sink | Spectrogram buffers in RAM; cleared on lock; temps only via `privateJobDir` or sealed write — never `stagingTemp` or shared cache |
| Protected | Spectral temps sealed; never shared-cache plaintext |
| Licence | No GPL/AGPL (incl. FFTW / Rubber Band); LGPL dynamic only; GPU/vendor packs → DEFERRED-FEATURES until licence row |
| Sources | Never modify originals; derived retains hash/version/recipe |
| Project format | Optional `validateSection` fields; empty omitted; `MUSIC_VERSION` stays **1** |
| Flag | Behind Music/post surface; unfinished dark |

## Persistence

Additive optional recipe fields; unknown retained; no destructive migration.

## Explicit non-goals

- GPU spectral packs / vendor SDKs (deferred).
- Real-time live spectral FX as Ableton-style devices (Ableton gaps track).
- ADR/Foley/SFX/conform/delivery primary UI.
- Committing vendor SDK trees.

## Patent note

`planning/legal/PATENT-CHECKLIST.md` lists spectral flux for **tempo detection** (allowed form) and Ableton “spectral fx” as an Ableton-gaps item — **not** a clearance for a spectrogram repair editor. Prefer generic UI; record any attorney-packet concern in the POST-spectral report. No FTO claim is made by this design.

## Tests (downstream POST-spectral)

- `test/spectralRepair*.test.ts` + native fixtures via `planning/hw.ps1` when DSP lands.
- Typecheck; full `npm test` + `build:native` before final if last A DSP commit of stage; `qaUi` before finishing UI.

## senior-engineer amends (accepted)

- Main-process offline job + sealed/privateJobDir temps; no audio-service keys/disk; RAM spectrogram cleared on lock.

## Downstream owner

**POST-spectral** (`2400a15`, lane A). **UIREVIEW-POST-spectral** (`2400b22`, lane B).

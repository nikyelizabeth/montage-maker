# Foley recording — written design

**Release:** 1.8.9  
**Companion report:** `planning/reports/POST-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Owner task:** POST-Foley (`2400a11`)  
**Folded:** drafts `516008–516009`; queue-hold `5169-Foley-cues` / `5170-Foley-record`

## Goal

Ship **Foley**: prep cues tied to picture/markers, and record takes that **reuse** punch + recordingStore (same recovery and protection rules as ADR). No second recorder.

## Already ships (reuse)

| Piece | Paths / symbols |
|---|---|
| Punch / recording / store / protection | Same as [audio-post-adr.md](audio-post-adr.md) |
| Timebase | `timebase.ts` — only clock |
| Markers | `markers.ts` — optional Foley cue↔marker links |
| DME effects role | `dmeRoles.ts` name-tag `foley` → effects role only (not a Foley workflow) |

## Missing for this cut

| Gap | Notes |
|---|---|
| Foley cue model | New `src/shared/music/foleyCues.ts`: prop/footstep/cloth categories, picture range, notes |
| Foley UI | New `Foley*.tsx` — cue prep + record surface |
| Record path | Explicit Start, visible indicator, one-click Stop via existing punch/recordingStore |
| Recovery | Takes bound to project; crash-recoverable; never discarded or reattached |

## Model

```
foleyCues.ts — parse/validate
model.ts     — additive Foley fields only
punch / recording / recordingStore — extend only (share with ADR; never fork)
Foley*.tsx   — new UI
commands.ts  — Foley registry entries; nothing in exposed-commands.json
```

| Rule | Detail |
|---|---|
| Recording UX | Explicit start; visible indicator; one-click Stop |
| Capture path | Same as ADR: live sealed `TakeWriter` only — never plain-then-`copyProtectedTake` |
| Journal / recovery UI | **Consume** the POST-ADR journal editor; Foley does not own a second journal format or editor |
| Pump | Foley UI only sets punch windows + existing `audioRecording` start/stop; indicator reads that session |
| RT | No alloc/lock/IPC/disk on audio thread |
| Protected | Foley audio sealed at capture; Foley notes/cue text on music section (not journal plaintext) |
| Hardware | OWNER-PRESENT for real mics; never change hardware settings |
| ADR files | Must-not-touch ADR-exclusive cue list modules; share recording primitives only; serialize punch/recordingStore edits with POST-ADR |
| Project format | Optional `validateSection` fields; empty omitted; `MUSIC_VERSION` stays **1** |

## Persistence

Additive optional fields; old projects without Foley byte-stable; protected never plaintext; no journal format bump.

## Explicit non-goals

- ADR cue list ownership (POST-ADR).
- SFX Library spotting (POST-SFX).
- Marketplace / commercial Foley packs.
- Hardware driver/gain changes.

## Tests (downstream POST-Foley)

- `test/foley*.test.ts`; recording-recovery tests stay green.
- Typecheck; `qaUi` before finishing UI.

## senior-engineer amends (accepted)

- Sealed live capture; consume ADR journal editor; no second recording flag/pump.

## Downstream owner

**POST-Foley** (`2400a11`, lane A). **UIREVIEW-POST-Foley** (`2400b21`, lane B).

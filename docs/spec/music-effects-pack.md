# Music effects pack (MS-1 remainder) — written design

**Release:** 1.8.7  
**Companion report:** `planning/reports/MX-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Owner task:** MX-effects-pack (`2300a10`)  
**Folded:** drafts `508003–508006` + FX half of `508010`; queue-hold `5084–5087` / `5091`

## Goal

Complete the **creative insert** remainder of MS-1: add missing built-in insert types (phaser, auto-filter, transient shaper, stereo imager, bitcrusher/lo-fi) with bypass, automation, PDC/latency reporting, and preview/export parity; **verify** that existing delay / chorus / flanger tempo-sync and ping-pong are real DSP parameters (not preset-only).

## Already ships (reuse — never re-queue as greenfield)

| Piece | Paths / symbols |
|---|---|
| Insert catalogue | `src/shared/audioInserts.ts` `INSERT_TYPES` / `INSERT_TYPE_ID` / `OFFerED_INSERT_TYPES` |
| Shipped kinds | `eq`, `highpass`, `lowpass`, `compressor`, `limiter`, `gate`, `delay`, `reverb`, `parametricEq`, `chorus`, `flanger`, `saturation`, `utility`, `convReverb`, `deEsser`, `multiband`, `hardware` |
| Native enum | `native/audio-service/src/Dsp.h` `mmdsp::FxType` (`None`…`Hardware`, `kTypeCount = 18`) |
| Factory presets | `factory.*` rows in `audioInserts.ts` (delay slap/ping-pong, chorus, flanger, …) |
| Editors / strip UI | existing insert editors under Music mixer (lane A must narrow to **new** types only) |

## Missing for this cut

| New type (proposed id) | Notes |
|---|---|
| `phaser` | Modulation; tempo-sync LFO optional like chorus/flanger |
| `autoFilter` | Envelope/LFO-driven filter |
| `transient` | Transient shaper (attack/sustain) |
| `imager` | Stereo width / mid-side imager (not “image” media) |
| `bitcrush` | Lo-fi bit depth / sample-rate reduction |

Exact wire kind integers: **assign next free ids after `Hardware = 17`** in one change that updates `INSERT_TYPE_ID`, `FxType`, and `kTypeCount` together (`typeKnown` is `k < kTypeCount`). Keep `INSERT_TYPE_ID` ↔ `FxType` 1:1. Phaser / autoFilter / bitcrush state is prepare-time `needsHeavy`, same as chorus. Delay/chorus/flanger work is **assertions first** — do not replace `delay()`. Leave `hardware` and `convReverb` alone. Catalogue surface symbol is `OFFERED_INSERT_TYPES`.

## Verify (existing types)

| Claim | Evidence to prove in MX-effects-pack |
|---|---|
| Delay ping-pong | Param index used by `factory.pingpong` / `factory.dlypingpong8d`; native `delay()` path |
| Delay / chorus / flanger tempo sync | Param tables comment “synced = one LFO cycle per note”; prove graph tempo (`TempoSeg`) reaches heavy path |
| Reverb | Already shipped; verify only — do not replace |

## Model

```
INSERT_TYPES += new kinds
FxType += matching enum values
defaultParams / process / latency for each new kind
insert editors + strip chips for new kinds only
```

| Rule | Detail |
|---|---|
| RT | No allocations, locks, IPC, or disk on the audio thread; prep params off-thread |
| Bypass / mix / automation | Same contracts as existing inserts |
| PDC | Report latency via existing insert latency helpers; no second compensation path |
| Protected | IR / presets remain encrypted; never shared-cache plaintext |
| Flag | Behind `musicStudio`; no new `exposed-commands.json` entries |
| Engine | Extend Music Studio insert bus only — never a second FX engine |

## Persistence

- Stay on `MUSIC_VERSION` **1** — never bump (newer `version` makes the section read-only). New kinds are ordinary insert entries; unknown kinds round-trip and bypass like `insertUnavailable`.
- No destructive migration; protected projects never write plaintext IR/preset blobs into documents.

## senior-engineer amends (accepted)

- Kinds 18+ + `kTypeCount` in one change; verify existing delay/modulation before rewriting.
- No new preload API / `exposed-commands.json` ids; any `audio:*` stays on guarded music IPC.

## Modules

| Module | Verdict |
|---|---|
| `audioInserts.ts` + param tables | **extend** |
| `Dsp.h` / heavy insert processors | **extend** for new kinds + verify sync |
| Insert editors for **new** types | **new/extend** (lane A Owns) |
| EQ / dynamics / convReverb / hardware | **must-not-touch** behaviour |

## Explicit non-goals

- Replacing shipped delay/reverb/chorus/flanger/saturation/convReverb.
- Racks, MIDI FX, launcher, expression maps, tempo editor (other MX-*).
- GPL DSP; purchases; committing vendor SDKs.
- Patent-unsafe “Ableton Link” or Rubber Band GPL backends.

## Patent note

Modulation / lo-fi inserts are ordinary DSP; session clip-launch patents are **out of scope** here. Record any attorney-packet touch in the effects-pack report only if a design copies a proprietary UI/UX claim (prefer generic editor layout).

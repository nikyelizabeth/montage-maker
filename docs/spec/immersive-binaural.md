# Immersive binaural monitoring (IMM-binaural contract)

Status: **written design for 1.8.8 first slice.** Licence decision for the HRTF source already ships in [binaural-hrtf.md](binaural-hrtf.md). Product DSP/UI (`BinauralMonitor.h`, headphone controls) are **missing** at activation.

Related: [binaural-hrtf.md](binaural-hrtf.md) · [immersive-objects.md](immersive-objects.md) · [immersive-limits.md](immersive-limits.md) · `planning/replan/IMM-1.8.8-COMMON.md`

## Goal
**Monitor-path-only** binaural headphone rendering of the immersive/object mix using the owned synthesised spherical-head HRTF. Bounce and export bytes must be identical with binaural on or off.

## HRTF (shipped decision — fold remainder here)

| Item | Status | Path |
|---|---|---|
| Owned synthetic head (Woodworth ITD + ILD shelves + pinna notch) | **chosen / usable** | [binaural-hrtf.md](binaural-hrtf.md) |
| `HrtfProvider` adapter slot | **specified** | same; no third-party data bundled |
| Third-party datasets / SOFA | **deferred** | DEFERRED-FEATURES row; needs dated official licence text |

IMM-binaural finalizes verification notes in `binaural-hrtf.md` only if a dataset is adopted; first ship does **not** wait on third-party verification.

## Insertion point (design)

- New `native/audio-service/src/BinauralMonitor.h`: convolution / HRTF lookup for the **monitor** bus only.
- **One stereo tap** of the post-export mix bus inside `MonitorMix`, **after** bounce/capture/export taps (see `MonitorSpeakers.h` comments), onto the **headphone pair only**. `SpeakerStage` remains the only speaker-device write. Cues, talkback, and export stay unconvolved. Binaural off = same sample-skip identity path as `SpeakerStage::identity()` — never a second parallel monitor stage “beside” speakers.
- Protocol: additive monitor flag + HRTF source id with a **field-level `requiredVersion`** (same pattern as `audioProtocol.ts`; current protocol version was **42** at activation). Omit new fields unless the negotiated version includes them; a missing field on a new service keeps today’s behaviour. **Do not** claim “older services ignore unknown fields” — Main refuses unexpected fields. Coordinate the version constant with IMM-calibration so the two tasks do not bump independently.
- HRTF impulse tables / `HrtfProvider.lookup` run only when the table is **built off the audio thread**; the callback indexes a prebuilt grid only (fixed arrays; no alloc, lock, wait, IPC, or disk in `process()` — copy the `SurroundPanner.h` / `MonitorSpeakers.h` RT rule).
- Stereo / binaural-off: bit-identical monitor output to today's path.

## UI

- Monitoring panel headphone control only: on/off, HRTF source list (**licensed sources only** — first ship shows "Generic head model"), short “exported audio unchanged” behind “?”.
- Files expected: extend `src/renderer/src/components/music/MonitorPanel.tsx` and/or `src/renderer/src/store/musicMonitor.ts` (lane A Owns — do not touch ObjectPanner / ADM / calibration speaker-map files in parallel).
- Command registry toggle in `src/shared/commands.ts`; **nothing** in `docs/automation/exposed-commands.json`.
- Hide control when no licensed HRTF is available (should not happen once owned model ships).

## Explicit non-goals
- Personalised / measured user HRTFs in v1 (adapter later).
- Dolby headphone virtualizer / Atmos names.
- Changing export or mastering paths.

## Tests (downstream IMM-binaural)
- Native: front centred; hard-left louder left with ITD in expected range; no RT alloc/lock.
- Bounce/export identity with binaural on vs off.
- Protocol + UI targeted tests; `planning/hw.ps1 test-rt` when DSP lands.
- Protected data never plaintext (IR/tables treated as derived media under COMMON rules).

## Downstream owner
**IMM-binaural** (`2350a11`, lane A). No separate UIREVIEW (secondary Monitoring control).

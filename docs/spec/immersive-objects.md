# Immersive objects + 3D panner (IMM-objects contract)

Status: **written design for 1.8.8 first slice.** No product modules yet (`objectAudio.ts` / `ObjectRenderer.h` / `ObjectPanner*.tsx` absent at activation). Builds on shipped surround foundations — never a second layout registry, panner law, monitor stage, or sample clock.

Related: [immersive-limits.md](immersive-limits.md) · [binaural-hrtf.md](binaural-hrtf.md) · [immersive-binaural.md](immersive-binaural.md) · [adm-bwf.md](adm-bwf.md) · PLAN 5120 / `planning/replan/IMM-1.8.8-COMMON.md`

## Goal
Optional **object** and **bed** authoring on the music project: portable coordinates, automation on the existing sample clock, native object→layout render that **reuses** `surroundPan` / `SurroundPanner.h` law, and a 3D object panner UI.

## Reuse (shipped — do not rebuild)

| Piece | Path / symbol | Notes |
|---|---|---|
| Layout registry | `src/shared/music/channelLayout.ts` `STANDARD_LAYOUTS` | mono…11.1.8 + custom + discrete |
| Surround panner TS | `src/shared/music/surroundPan.ts` `SURROUND_PAN_FORMATS`, `surroundPanMatrix`, `planSpatialProcessing` | lcr / 5.1 / 7.1 / 7.1.4; stereo/mono → `{ spatial: false }` |
| Surround panner native | `native/audio-service/src/SurroundPanner.h` | `kMaxCh = 12`; twin of TS law |
| Surround UI hooks | `src/renderer/src/components/music/SurroundPanner.tsx` | Labs `labs.surroundPanner`; reuse pad helpers only |
| Track field today | `MusicTrack.surroundPan` in `model.ts` | Channel-bed style pan into wide master |
| Graph wire | `audioGraph.ts` `surroundPan` / `masterFormat` | Protocol ≥36 |

## Additive model (IMM-objects)

- New module `src/shared/music/objectAudio.ts`: parse/validate types for **beds** (fixed layout channel sources) and **objects** (point sources with **azimuth / elevation / distance / size** only — one polar model). UI “numeric XYZ” is a **view** of that polar model, not a second stored coordinate system.
- Optional fields on the music section / tracks as **siblings of** `MusicTrack.surroundPan` — **additive**. Do not stuff unknown keys inside `surroundPan` (`parseSurroundPan` rejects them). Omit empty object keys so an old music payload without objects resaves unchanged; project-level `[unknown: string]` retention still applies for foreign keys.
- Stable ids; coordinates portable (same azimuth convention as `channelLayout.ts` / `surroundPan.ts`: 0° front, positive = left; elevation 0 = ear level).
- Automation: object position params on the **existing** automation sample clock (`automation*.ts`) — no second clock.
- Distance / size may extend `SurroundPanner.h` **only** if required by this contract; never fork the constant-power law into a parallel kernel.
- RT: fixed arrays; configure off callback; no alloc/lock/wait/IPC/disk in `process()` (same rule as `SurroundPanner.h`).

## Native render

- New `native/audio-service/src/ObjectRenderer.h`: object→layout gains via shared panner law into the current master format.
- Zero objects / stereo or mono master: **bit-identical** to pre-change path; `planSpatialProcessing`-style lazy load — no object stage loaded.
- No RT allocations, locks, IPC, or disk on the audio thread; tables prepared off-callback.
- Offline bounce equals live for a deterministic fixture.

## UI

- New `ObjectPanner*.tsx` (top + side views, numeric XYZ, keyboard nudge, automation write).
- Commands registered in `src/shared/commands.ts` (Ctrl K); **nothing** added to `docs/automation/exposed-commands.json`.
- Shared tokens/components; all themes; menu row preserved; no second page selector.
- Behind Music immersive surfaces only as Labs/flag policy already used for surround (`labs.surroundPanner` or successor named in IMM-objects report) — unfinished work stays dark.

## Explicit non-goals (this cut)
- 9.1.6 / 11.1.x panner angles (unverified — [immersive-limits](immersive-limits.md) G1).
- Dolby Atmos object profiles / DAMF.
- Second registry or second monitor stage.

## Tests (downstream IMM-objects)
- `test/objectAudio*.test.ts` — parse, ranges, additive save/load, unknown retention.
- Native object fixtures + surround parity via `planning/hw.ps1` when DSP lands.
- Stereo / empty-object golden: no spatial object stage.
- Typecheck; MAP regenerate if contracts change.

## Downstream owner
**IMM-objects** (`2350a10`, lane A). UIREVIEW-IMM-objects after UI lands.

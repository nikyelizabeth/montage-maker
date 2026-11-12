# Time anchoring rules (FC3 / Foundations Stage 1)

Owner requirement 2026-11-09 23:37. **No rewrite of the time system** — rules wire onto `src/shared/music/timebase.ts`. Related: `docs/spec/2026-11-04-timing-model.md`, montage seconds in `src/shared/montage/model.ts`, UI-only Combined zoom/scroll in `src/renderer/src/store/combinedAxis.ts` (not persisted).

## 1. Four anchor kinds

| Kind | Stored unit | Follows tempo? | Follows fps change? | Follows sample-rate change? |
|---|---|---|---|---|
| **beat** | musical tick (480 / quarter); bar/beat/tick via `TempoMap` | **yes** — tick fixed, sample/seconds move | no (tick → sample via tempo at project sr) | rebuild `TempoMap` at new sr; tick fixed |
| **frame** | integer video frame index at project rational fps | **no** | **keeps frame index**; absolute seconds change | frame → samples at new sr |
| **sample** | integer audio sample index at project rate | **no** | sample → frames may shift display | **keeps sample index**; seconds = sample/sr |
| **absolute** | float seconds (legacy montage / ignore-tempo) | **no** | seconds fixed; frame index may shift | seconds fixed; sample = round(sec×sr) |

Music clips keep the existing `AnchorMode`: `musical` ≡ **beat**, `absolute` ≡ **absolute** (via samples). Video clips use `ClipInstance.timeAnchor` (`beat` \| `frame` \| `sample` \| `absolute`); **absent = absolute** (legacy projects).

## 2. Defaults by item type

| Item | Default anchor | Opt-in |
|---|---|---|
| MIDI / loop music clips | beat (`musical`) | absolute for recorded audio (existing) |
| Recorded audio music clips | absolute | — |
| Montage video `ClipInstance` | **absolute** (legacy) | beat / frame / sample via FC3 helpers |
| Automation points | musical or absolute (existing) | — |
| Combined axis zoom/scroll | N/A (UI only; not project data) | — |

## 3. Authoritative conversion matrix

All scheduling conversions go through `src/shared/music/timebase.ts`. Montage still **stores** float seconds for video; resolve anchors at boundaries.

| From → to | Function | Rounding / ε |
|---|---|---|
| ticks → samples | `TempoMap.ticksToSamples` | nearest sample; step ε=`TIME_ROUND_TRIP.sampleStep` (0); ramp ε=`sampleRamp` (1) |
| samples → ticks | `TempoMap.samplesToTicks` | fractional ticks kept |
| samples ↔ BBT | `samplesToBbt` / `bbtToSamples` | floor tick + `subTick` |
| samples → frames | `samplesToFrames` | **floor**; BigInt exact |
| frames → samples | `framesToSamples` | **ceil** of exact start; frames→samples→frames identity (ε=0) |
| seconds → samples | `secondsToSamples` | nearest sample; round-trip ≤ `0.5/sr` s |
| seconds → frames | `secondsToFrames` | floor/round/ceil; 1e-9 boundary guard |
| frames → seconds | `framesToSeconds` | display only |
| music sample ↔ video frame | `musicSampleToVideoFrame` / `videoFrameToMusicSample` | `SyncModel.videoOffsetSamples`; latency not applied here |
| anchor → sample/seconds | `resolveAnchorToSample` / `resolveAnchorToSeconds` | per kind above |

`combinedAxis` does **not** convert time domains; it only shares px/second and scrollX while Combined Studio is mounted.

## 4. Change rules

### Tempo change
- **beat**: keep tick; recompute sample/seconds on the new `TempoMap` (`relocateAnchorAfterTempoChange` / `locateAfterTempoChange` for music).
- **frame / sample / absolute**: stored unit unchanged; video absolute `start` seconds unchanged.

### fps change
- **frame**: keep frame index; seconds = `framesToSeconds`.
- **beat / sample / absolute**: keep stored unit; derived frame index may change.

### sample-rate change
- **sample**: keep sample index; seconds change.
- **beat**: same ticks on a `TempoMap` rebuilt at the new rate.
- **absolute**: keep seconds; sample = `secondsToSamples`.
- **frame**: keep frame; samples via `framesToSamples` at new sr.

### Move between studios
- Anchors are project data on the item; studio switch is view-only and must not strip `timeAnchor` / tick / frame / sample fields.
- Cross-studio edits that touch music + video must be **one** immer `edit()` recipe (one undo step). No separate transaction DB.

## 5. Save / undo / export

- Persist `timeAnchor` and the matching `anchorTick` / `anchorFrame` / `anchorSample` on video clips; omit fields when absolute (default).
- Undo/redo uses existing immer patches; beat relocation after tempo must share the same step when both change.
- Export resolves anchors to samples/frames through this contract before mix/encode. Song-into-Music-Video export mix is **3500c** (Depends); A/V ≤ 1 frame is proven there.

## 6. Enforcement

- Property tests: `test/timebaseAnchoring.test.ts`, fixtures in `test/timebase.test.ts`.
- Refuse new conversion helpers outside `src/shared/music/timebase.ts`: `test/timebaseContractGuard.test.ts`.

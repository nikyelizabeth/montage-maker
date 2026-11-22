# Immersive audio limits register (1.8.8)

Status: **register only.** Limits come from measured code, cited standards, or device/codec ceilings. Every row cites a source or a measurement. Related product-wide register: [2026-11-05-limits-register.md](2026-11-05-limits-register.md) (do not duplicate rows there unless a value changes).

Evidence tags: **[repo]** verified in code + test; **[doc]** external/help citation; **[untested]** built or planned, no measurement in this audit; **[gap]** missing for later IMM tasks.

Refresh date: 2026-11-21 (IMM-foundation-audit); honesty pass 2026-11-22 (IMM-contract).

## 0. Honesty (1.8.8 first slice — IMM-contract)

| Topic | Status at activation | Owner task / deferral |
|---|---|---|
| Layout registry + surround panner (≤7.1.4) + monitor L/R/Sub | **shipped** | reuse — never rebuild |
| Immersive object authoring / ObjectRenderer / 3D object panner | **missing** | IMM-objects |
| Binaural monitor DSP (owned HRTF decision exists) | **partial** (decision only) | IMM-binaural |
| ADM BWF axml+chna import/export | **missing** | IMM-ADM |
| N-channel speaker calibration UI | **missing** (L/R/Sub only) | IMM-calibration |
| Room measurement | **deferred** | 1.8.8b / 90-DEFERRED |
| Dolby Atmos / DAMF / Atmos ADM / Dolby names in UI | **deferred** | DEFERRED-FEATURES; legal file required |
| IAMF product encode/export | **deferred** (eval: defer) | [iamf-evaluation.md](iamf-evaluation.md); 1.8.8b |
| 9.1.6 / 11.1.x panner angles | **unverified** — do not invent | 90-DEFERRED G1 |
| W64 writer | **missing** (RF64 covers >4 GB) | 90-DEFERRED |
| Stereo / mono master spatial load | **zero** (`planSpatialProcessing`) | invariant — keep |
| Hardware calibration claims | **untested** unless OWNER-PRESENT dated evidence | never change drivers/gain |

Activation ledger: `planning/reports/IMM-contract.md`. Written designs: [immersive-objects.md](immersive-objects.md), [immersive-binaural.md](immersive-binaural.md), [adm-bwf.md](adm-bwf.md), [immersive-calibration.md](immersive-calibration.md), [binaural-hrtf.md](binaural-hrtf.md).

## 1. Device

| ID | Limit | Value | Source / measurement | Notes |
|---|---|---|---|---|
| IMM-D1 | Monitor speaker outputs addressable | 0..63 (`SPEAKER_MAX_OUTPUT`) | [repo] `src/shared/monitorSpeakers.ts` `SPEAKER_MAX_OUTPUT`; protocol 37 / `test/monitorSpeakers.test.ts` | Left / Right / Sub only today (`SPEAKER_ROLES`). |
| IMM-D2 | Monitor trim | −24..+12 dB | [repo] `SPEAKER_TRIM_MIN_DB` / `SPEAKER_TRIM_MAX_DB`; native `MonitorSpeakers.h` | |
| IMM-D3 | Monitor delay | 0..20 ms (~6.9 m at 343 m/s) | [repo] `SPEAKER_DELAY_MAX_MS`; `SPEED_OF_SOUND` | Setup step; jumps read position. |
| IMM-D4 | Bass-management crossover | 40..200 Hz (default 80) | [repo] `CROSSOVER_*`; Butterworth/LR4 in TS + native | Sub silent without bass management on a stereo master. |
| IMM-D5 | ASIO channel-name list | ≤32 names × 64 chars | [repo] `src/shared/audioDevices.ts` channel-name parse; `test/asioDevices.test.ts` | Open driver only. Default open outputs: first stereo pair (`ASIO_DEFAULT_OUTPUTS = 2`). |
| IMM-D6 | ASIO output pair start | even index 0..30 | [repo] `validOutputChannelStart`; DeviceSession §4 | Multichannel beyond a stereo pair is not the default open path. |
| IMM-D7 | WASAPI shared | Follows Windows speaker setup | [repo] `BACKEND_LABELS` / platform table in `audioDevices.ts`; fallback tests in `test/asioDevices.test.ts` | Support: **tested** (Windows). |
| IMM-D8 | WASAPI exclusive | Raw interface channels (no speaker meaning) | [doc] `audioDevices.ts` platform table: built, **untested** | |
| IMM-D9 | CoreAudio | Channel layout tags (planned) | [doc] platform table: **untested** / not built or run on this tree | |
| IMM-D10 | Record input channels per track | 1..8 | [repo] `INPUT_SOURCE_MAX_CHANNELS` / `MAX_REC_TRACK_CHANNELS` | Not a speaker-layout ceiling. |

## 2. Plugin (VST3)

| ID | Limit | Value | Source / measurement | Notes |
|---|---|---|---|---|
| IMM-P1 | Scan channel count per bus | 0..64 | [repo] `src/shared/plugins/scan.ts` `MAX_CHANNELS`; `test/pluginBusNegotiation.test.ts` | |
| IMM-P2 | Bus negotiation | exact / subset / upmix; never silent drop | [repo] `src/shared/plugins/busNegotiation.ts` `negotiateBus` | Count→layout map: 1 mono, 2 2.0, 6 5.1, 8 7.1, 12 7.1.4, 14 7.1.6, 16 9.1.6, 20 11.1.8. |
| IMM-P3 | Effect mono↔stereo auto | refused when would need split/downmix confirm | [repo] `pluginBusNegotiation.test.ts` | |

## 3. File / codec

| ID | Limit | Value | Source / measurement | Notes |
|---|---|---|---|---|
| IMM-F1 | Classic RIFF/WAV data | ≤ ~4 GiB (`MAX_WAV_DATA_BYTES`) | [repo] `src/shared/audioRender.ts`; help `docs/help/music/export-wav.md` | |
| IMM-F2 | RF64 past 4 GiB | yes; data ≤ 2^40 bytes | [repo] `src/shared/channelMask.ts` `needsRf64` / `MAX_RF64_DATA_BYTES`; `test/multichannelExport.test.ts` (“RF64 past 4 GB…”) | EBU Tech 3306. |
| IMM-F3 | Sony Wave64 (W64) writer | **missing** | [gap] FFmpeg lists `w64` muxer/demuxer (`docs/codec-evidence/*`); product export path does not write W64 | RF64 covers >4 GB WAV; W64 is optional compatibility. |
| IMM-F4 | WAVEFORMATEXTENSIBLE masks | roles with bits in `WAV_SPEAKER_BITS` | [repo] `channelMask.ts`; multichannel export tests | Wide / Lsx / Ltm / Lts etc. → mask 0 + `mmcl` layout chunk. |
| IMM-F5 | AAC product ceiling | 8 ch (public-safe aac_mf → 2 ch) | [repo] `src/shared/audioQuality.ts` `maxChannels`; `test/audioQuality.test.ts` / `test/publicSafeCallSites.test.ts` | |
| IMM-F6 | FLAC / PCM product ceiling | 8 ch | [repo] `audioQuality.ts` | Layout model goes to 20 ch (11.1.8); export ceiling is lower. |
| IMM-F7 | Opus / MP3 product ceiling | 2 ch | [repo] `audioQuality.ts` | Opus mapping-family multichannel **not** offered [untested vs codec]. |
| IMM-F8 | Clip decode / stream source channels | ≤8 (`MAX_SOURCE_CHANNELS`) | [repo] `src/shared/audioStream.ts`; `audioDecode.ts` refuses ch===7 | |

## 4. Mixer / panner / CPU

| ID | Limit | Value | Source / measurement | Notes |
|---|---|---|---|---|
| IMM-C1 | Layout registry | mono…11.1.8 + custom + discrete (no model max) | [repo] `STANDARD_LAYOUTS` in `channelLayout.ts`; `test/channelLayout.test.ts` | |
| IMM-C2 | Mixer bus formats | mono, 2.0, lcr, 5.1, 7.1, 7.1.4 | [repo] `busFormat.ts` `BUS_FORMAT_IDS`; `test/busFormat.test.ts` | 9.1.x / 11.1.x are registry-only today. |
| IMM-C3 | Surround panner formats | lcr, 5.1, 7.1, 7.1.4 | [repo] `SURROUND_PAN_FORMATS`; native `kMaxCh = 12` | Stereo/mono master: zero spatial load (`planSpatialProcessing`). |
| IMM-C4 | Sample-rate model | 8 kHz..192 kHz | [repo] `MIN/MAX_SAMPLE_RATE_HZ` | Device support separate. |
| IMM-C5 | Immersive CPU / object-count budgets | **not measured** | [untested] deferred to IMM-bench-journeys | Stereo path must stay zero spatial load. |

## 5. Verified speaker positions (panner)

Azimuth degrees: 0 = front, positive = left (same as `channelLayout.ts` / `surroundPan.ts`). Elevation 0 = ear level.

### 7.1.4 — verified [repo]

Source: `src/shared/music/surroundPan.ts` `POSITION`; native twin `native/audio-service/src/SurroundPanner.h` `layoutOf(S714)`; tests `test/surroundPan.test.ts`, `test/surroundPanFixture.test.ts`.

| Role | Azimuth ° | Elevation ° |
|---|---|---|
| L | 30 | 0 |
| R | −30 | 0 |
| C | 0 | 0 |
| LFE | (not on a ring; LFE send only) | — |
| Lss | 90 | 0 |
| Rss | −90 | 0 |
| Lrs | 150 | 0 |
| Rrs | −150 | 0 |
| Ltf | 45 | 45 |
| Rtf | −45 | 45 |
| Ltb | 135 | 45 |
| Rtb | −135 | 45 |

5.1 uses Ls/Rs at ±110° (same file). LCR uses L/R/C only.

### 9.1.6 — layout roles exist; panner positions **unverified** [gap]

Registry: `STANDARD_LAYOUTS` id `9.1.6` = BASE_9_1 (7.1 + **Lw, Rw**) + Ltf Rtf **Ltm Rtm** Ltb Rtb (`channelLayout.ts`).  
`POSITION` has no Lw/Rw/Ltm/Rtm. Do **not** enable spatial panning for 9.1.6 until angles are cited (ITU-R BS.2051 / product decision) and added to the shared panner + native kernel + tests.

### 11.1 (11.1.2 / 11.1.8) — layout roles exist; panner positions **unverified** [gap]

Registry: `11.1.2` / `11.1.8` add **Lsx, Rsx** (and height Lts/Rts on 11.1.8). Comment in `channelLayout.ts`: “exact positions must be confirmed against the cited standard before a spatial panner uses them.”  
Same rule as 9.1.6: no invented angles.

## 6. Foundations that already exist (do not rebuild)

- Layout registry + routing: `src/shared/music/channelLayout.ts`
- Bus up/down-mix: `src/shared/music/busFormat.ts`
- Surround panner (TS + native + UI): `surroundPan.ts`, `SurroundPanner.h`, `SurroundPanner.tsx`
- Monitor speaker stage (L/R/Sub): `monitorSpeakers.ts`, `MonitorSpeakers.h`
- VST3 bus negotiation: `src/shared/plugins/busNegotiation.ts`
- Multichannel WAV masks + RF64: `src/shared/channelMask.ts`

## Related

[Limits register (SA3)](2026-11-05-limits-register.md) · [ADDENDUM-IMMERSIVE-AUDIO](../roadmap/ADDENDUM-IMMERSIVE-AUDIO-2026-11-04.txt) · [IMM-1.8.8 common](../../planning/replan/IMM-1.8.8-COMMON.md) · [IAMF eval](iamf-evaluation.md) · [IMM-contract report](../../planning/reports/IMM-contract.md)

# Immersive speaker calibration (IMM-calibration contract)

Status: **written design for 1.8.8 first slice.** Extends the shipped monitor speaker stage (Left/Right/Sub). **Room measurement deferred** to 1.8.8b.

Related: [immersive-limits.md](immersive-limits.md) · `src/shared/monitorSpeakers.ts` · `native/audio-service/src/MonitorSpeakers.h` · `planning/replan/IMM-1.8.8-COMMON.md`

## Goal
N-channel **speaker calibration** for any layout from the registry: per-speaker device output, trim, distance delay, and a safe capped test tone — in the existing Speaker setup UI. Never invent a second monitor stage.

## Shipped baseline (reuse)

| Piece | Path / symbol | Today |
|---|---|---|
| Monitor map TS | `src/shared/monitorSpeakers.ts` `SPEAKER_ROLES = left/right/sub` | Trim −24..+12 dB; delay 0..20 ms; bass management LR4; `SPEAKER_MAX_OUTPUT = 63` |
| Native stage | `MonitorSpeakers.h` / `MonitorMix.h` | Applied at device write only; mix/export before stage |
| Protocol | `audioProtocol.ts` version 37 `monitorSpeakers` | Older services ignore |
| UI | `MonitorSpeakerSetup.tsx` inside `MonitorPanel.tsx` | Main/Alt maps |
| Store | `src/renderer/src/store/musicMonitor.ts` | Monitoring never enters track graph / export |

Default stereo map remains an exact bypass (Left→Out1, Right→Out2, no Sub, 0 dB, 0 ms).

## Extension (IMM-calibration)

- Generalise speaker roles from fixed L/R/Sub to **layout-driven** roles from `channelLayout` / active monitor layout (still one map per Main/Alt set). Native generalisation of `kSpeakers = 3` must stay a **preallocated cap**; stereo identity bypass remains a sample skip (no alloc/lock/wait/IPC/disk in `process()` — same RT rule as `MonitorSpeakers.h`).
- Keep the same trim/delay ranges and bass-management rules unless a measured limit change is registered in immersive-limits.
- Safe pink-noise / tone burst: capped level, clear stop on blur/close; never change OS/driver/Focusrite Control gain.
- Persistence: additive schema/version; old stereo Main/Alt maps load unchanged; golden stereo buffer bit-identical. Omit empty/default-only extensions so classic maps resave unchanged.
- Protocol: field-level `requiredVersion` (coordinate with IMM-binaural; do not bump `PROTOCOL_VERSION` independently). Omit new fields unless negotiated version includes them; missing field = today’s L/R/Sub behaviour.

## UI
- Extend `MonitorSpeakerSetup.tsx` / Monitoring Speakers box — not a new page.
- Per-speaker pickers, trim/delay, test tone; keyboard + numeric; all themes; Ctrl K via `commands.ts`.
- **Nothing** in `docs/automation/exposed-commands.json`.

## OWNER-PRESENT
- Real interface claims only with `planning/OWNER-PRESENT` dated that day.
- Never change hardware settings, drivers, or gain.
- Room measurement (sweep → proposed trim/delay) is **out of scope** — 90-DEFERRED / 1.8.8b.

## Protected media
- Manual calibration in this cut is **map numbers only** (no capture files). Any later room-measure / IR path (1.8.8b) must use the same staging contract as ADM: `privateJobDir()`, `writeEncrypted` / sealed project fields, no new temp directory, `clearStaging` on lock (`docs/PHASE-D-INTEGRATION.md` hazard 9).

## Tests (downstream IMM-calibration)
- `test/monitorSpeakers*.test.ts` + native monitor fixtures.
- Old stereo load + default bypass golden.
- Validation: finite ranges; no duplicate outputs unless explicitly allowed.
- `planning/hw.ps1 test-rt` when native touched.

## Downstream owner
**IMM-calibration** (`2350a13`, lane A). UIREVIEW-IMM-calibration after UI lands.

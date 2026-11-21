# IMM-foundation-audit

Agent: cursor  
Release: 1.8.8  
Result: done  
Date: 2026-11-21

## Journey status
J1 mix/master/export and J4 sound-mix/delivery: **preserve, no status change** (audit/docs only; no product behaviour change).

## What / why
Verify surround foundations already on develop and register measured/known limits so later IMM tasks add only what is missing (never a second layout registry, panner, or monitor stage). Deliverables: audit table, `docs/spec/immersive-limits.md`, gaps for IMM-foundation-gaps.

## Checks (verbatim)

```
> montage-maker@1.6.22 typecheck
> tsc --noEmit
(exit 0)
```

Targeted suite (channelLayout, surroundPan*, monitorSpeakers, busFormat, pluginBusNegotiation, multichannelExport, asioDevices, audioQuality):

```
ℹ tests 94
ℹ pass 94
ℹ fail 0
duration_ms 1726.1562
```

```
ℹ tests 5   (audioQuality.test.ts alone)
ℹ pass 5
ℹ fail 0
```

Full suite before commit:

```
ℹ tests 6541
ℹ pass 6529
ℹ fail 1
ℹ skipped 11
duration_ms 144457.9013
✖ native sample stream: head, streaming, budget, eviction, failures, concurrency
  AssertionError: FAIL: voice prefetched ahead (sample_stream_test.cpp:250)
```

Unrelated to this audit (no src/native edits). Targeted immersive tests remain green.

`npm run build` — exit 0 (electron-vite build, all three targets).

## Checkpoint 1 — Audit table

| Feature | File / symbol | Test | Verdict |
|---|---|---|---|
| Layout registry + routing | `src/shared/music/channelLayout.ts` (`STANDARD_LAYOUTS`, `defaultRouting`, `parseLayout`) | `test/channelLayout.test.ts` — pass (quoted above as part of 94) | **exists** |
| Bus formats + downmix/upmix | `src/shared/music/busFormat.ts` (`busConversion`, `resolveBusGraph`); caps at 7.1.4 | `test/busFormat.test.ts` — pass (“downmix fixtures”, “upmix never invents content”) | **exists** (partial vs registry: no 9.1.6/11.1 bus ids) |
| Surround panner (TS) | `src/shared/music/surroundPan.ts` (`SURROUND_PAN_FORMATS`, `surroundPanMatrix`) | `test/surroundPan.test.ts`, `test/surroundPanFixture.test.ts` — pass | **exists** (lcr/5.1/7.1/7.1.4 only) |
| Surround panner (native) | `native/audio-service/src/SurroundPanner.h` (`kMaxCh=12`, `layoutOf`) | Fixture parity via `surroundPanFixture.test.ts` — pass; native `surround_test.cpp` **untested this session** (no hw.ps1) | **exists** |
| Surround panner (UI) | `src/renderer/src/components/music/SurroundPanner.tsx` | `test/surroundPannerKeys.test.ts` — pass | **exists** |
| Monitor speaker stage (TS) | `src/shared/monitorSpeakers.ts` (Left/Right/Sub, trim/delay/bass) | `test/monitorSpeakers.test.ts` — pass | **exists** (stereo+sub only) |
| Monitor speaker stage (native) | `native/audio-service/src/MonitorSpeakers.h` `SpeakerStage` | Covered via protocol/monitor unit tests in the 94; native soak **untested this session** | **exists** |
| VST3 bus negotiation | `src/shared/plugins/busNegotiation.ts` `negotiateBus` | `test/pluginBusNegotiation.test.ts` — pass | **exists** |
| WAVE channel masks + RF64 | `src/shared/channelMask.ts` (`WAV_SPEAKER_BITS`, `needsRf64`, `exportWavHeader`) | `test/multichannelExport.test.ts` — pass (“RF64 past 4 GB…”, FFmpeg layout fixtures) | **exists** |
| W64 (>4 GB / Sony Wave64) | product writer | none | **missing** (FFmpeg can mux `w64`; app writes RF64) |
| FLAC/AAC/Opus channel ceilings | `src/shared/audioQuality.ts` (`maxChannels`: FLAC/PCM/AAC 8, Opus/MP3 2) | `test/audioQuality.test.ts` — pass 5/5 | **exists** (product ceilings) |
| Device channel counts | `src/shared/audioDevices.ts`, `SPEAKER_MAX_OUTPUT=63`, ASIO ≤32 names / stereo pair default | `test/asioDevices.test.ts` — pass; WASAPI exclusive + CoreAudio marked untested in platform table | **partial** |

Baseline refresh (IMM-1.8.8-COMMON): EXISTS list still accurate; MISSING list (objects, HRTF, ADM, IAMF, multichannel calibration) still accurate — confirmed by file search, no new modules for those.

## Checkpoint 2 — Limits register

Written: `docs/spec/immersive-limits.md` (device, plugin, file/codec, mixer/CPU, verified 7.1.4 positions; 9.1.6 / 11.1 marked unverified for panner).

## Checkpoint 3 — Gaps for IMM-foundation-gaps

| Gap | Bounded fix (≤3 h) or defer | Suggested files |
|---|---|---|
| G1. Panner has no angles for Lw/Rw (9.1) / Lsx/Rsx / Ltm Rtm Lts Rts | **Defer** until owner/manager cites ITU-R BS.2051 (or equivalent) angles — do not invent. Record citations then add to `POSITION` + native `layoutOf` + tests (~2 h once angles approved). | surroundPan.ts, SurroundPanner.h, tests |
| G2. `BUS_FORMAT_IDS` / mixer master stop at 7.1.4 while registry has 9.1.6 / 11.1.x | **Defer** to a follow-up after G1 (bus format + graph + master menu + native kMaxCh). Estimate >3 h → split as 5124b when gaps task starts. | busFormat.ts, model.ts, SurroundPanner.h |
| G3. Monitor stage is L/R/Sub only | **Defer** to IMM-calibration-* (slice already queued); foundation-gaps only if audit needed a minimal multi-speaker map for calibration hooks — calibration tasks own UI. | monitorSpeakers.ts / MonitorSpeakers.h |
| G4. Honest surfacing of export ceilings (layout 20 ch vs AAC/FLAC/PCM 8, Opus 2) | **≤3 h**: help + limits page already partly cover; add/verify UI/help callouts that cite `audioQuality.maxChannels` / immersive-limits IMM-F5..F7. No second registry. | docs/help/, immersive-limits.md (already), optional small UI notice |
| G5. W64 writer | **Defer**: RF64 already covers >4 GB ([repo]); W64 is compatibility only — queue only if a delivery target requires it. | channelMask / audioRender |
| G6. Limits register L-31/L-34 stale (“not in code”) | **≤1 h**: update `docs/spec/2026-11-05-limits-register.md` rows to point at `channelMask.ts` and `busNegotiation.ts` (docs-only; may need Owns expand or a docs follow-up). | 2026-11-05-limits-register.md |
| G7. Objects / HRTF / ADM / IAMF / room measure | **Defer** to queued IMM-object-*, IMM-HRTF-*, IMM-ADM-*, IMM-IAMF-*, IMM-room-measurement (out of foundation-gaps Owns for greenfield). | (later tasks) |
| G8. Device exclusive/ASIO multichannel / CoreAudio channel tags unmeasured | **Defer** to hardware matrix / IMM-bench; record as untested in immersive-limits (done). | — |

**IMM-foundation-gaps should pick first:** G4 (honest ceilings) and any approved G1 angles; split G2 if started. Do **not** rebuild layout registry / panner / monitor stage.

## Codex / Cursor decisions
- Reuse existing single registries; audit-only Owns respected (no `src/` edits).
- 11.1 / 9.1.6 positions left **unverified** rather than inventing angles (safest; matches `channelLayout.ts` comment).
- W64 marked missing but not a blocker while RF64 exists.
- Dirty tree on entry: many unrelated planning/docs/shots paths — listed in CODEX-LOG; **not** committed.

## Commits
- `a05ce1144` 1.8.8 immersive: IMM-foundation-audit limits register and gap list (Cursor)

## Follow-ups
None required from this audit beyond the already-queued `5124-IMM-foundation-gaps.md` consuming G1–G8.

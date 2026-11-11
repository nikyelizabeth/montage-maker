# ADR-004: Render graph, cache and planner — promote only measured wins

Date: 2026-11-11 · Task: ARCH-render-graph-and-planner (3514n) · Agent: claude-opus · Status: accepted (prototype evidence), build tasks queued
Design: [RENDER-ARCHITECTURE.md](../design/RENDER-ARCHITECTURE.md) · Evidence: [render-proto-results.md](../reports/render-proto-results.md)

## Context
The owner asked for a better media-rendering architecture (codec-neutral interface, incremental rendering, content-addressed cache,
one render many deliverables, planner, local render service), promoting only what wins on measurement. The current export
(`src/main/render.ts`) is already a three-level content-addressed graph (clip segments → lanes → scene composites) with an 8 GB LRU cache.

## Measurement (synthetic loop-heavy 16-panel 1080p scene, 20 s, i9-10900K, not a quiet run, 2 rounds; every output bit-exact by decoded MD5)
| Question | Today | Graph alternative | Result |
|---|---|---|---|
| Audio-only edit | 3.8 s full | remux cached picture stream: 54 ms | **win ~70×** |
| 4 deliverables | 12.3 s, 103 CPU-s | one compose + split: 9.2 s, 79 CPU-s, 2.2 GB RSS | **win −26 % wall** |
| Quality change | 3.7 s | from lossless master: 2.7 s (+2.3 s + 200 MB to make it) | no (1.37×, 600 MB/min) |
| 4 deliverables via master | 12.3 s | 9.6 s + 2.3 s master | no (≈ shared compose, more disk) |
| One panel changed | 3.8 s | overlay on master: 3.3 s | no (1.16×, unsafe with cross-panel looks) |
| Compose→encoder process boundary | 4.1 s, 37 CPU-s | raw pipe: 5.2 s, 61 CPU-s | cost +27 % wall, +65 % CPU |

## Decision
1. **Adopt** a level-4 *picture stream* node (picture-only final encode, cached by `pictureKey`) so audio-only and same-family container
   changes remux instead of re-render. Build task 3514na.
2. **Adopt** shared-compose multi-deliverable export (one compose, `split=N`, N encoders) with a memory guard (fallback: one after another).
   Build task 3514nb (engine + planner strategy; UI to request several deliverables reuses the Export window's goal list).
3. **Adopt** the planner strategy + plain reason in `ExportEstimate` (copy / remux / shared / full). Folded into 3514na/3514nb.
4. **Contract only**: the codec-neutral `FrameStream`/`PcmStream`/`SinkCaps` types. FFmpeg encoders stay fused in one process (the measured
   boundary cost is too high for local export); non-FFmpeg sinks (frame serving, Spout, live) use the boundary.
5. **Reject (for now)**: lossless master cache, one-panel patching, frame-level export cache. Revisit the master only with a measured
   compose-heavy project where compose ≥ 50 % of export time.
6. **Design only**: local render service. New loopback IPC surface ⇒ senior-engineer review + manager gate before any code (proposed task).
7. 3514k's proposed scale-before-split / loop-segment reuse (3.3× / ~20× CPU in the compose stage) fits as a segment/lane-level graph
   optimisation; the manager places it (unchanged proposal).

## Consequences
- No change to shipped output: every build task proves identical decoded frames against today's path and keeps today's path as fallback.
- Existing cache keys stay valid; new key family `picture_*`, new version constant.
- Limits: synthetic sources, one 16-panel shape, not a quiet PC. Build tasks re-measure on a real project fixture before enabling by default.

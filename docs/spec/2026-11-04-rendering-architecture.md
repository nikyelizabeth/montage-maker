# Rendering and audio architecture (ARCH-3)

Status: specification and measurement plan. **No product behaviour changes.** Source: `planning/roadmap/ADDENDUM-ARCH-2026-11-04.txt` (owner requirements 6, 7, 8) and `docs/roadmap/ADDENDUM-ENGINE-ARCHITECTURE-2026-11-04.txt`. Pointers: [docs/roadmap/ADDENDUM-ARCH-2026-11-04.txt](../roadmap/ADDENDUM-ARCH-2026-11-04.txt), [architecture readiness](architecture-readiness.md), [timing model](2026-11-04-timing-model.md), [DAW engine ADR](2026-11-04-daw-engine-adr.md).

Decision recorded by the owner: two specialised engines (video engine: preview + FFmpeg export; audio engine: native JUCE audio service in its own process), coordinated by a Mirage-owned architecture (one timing model, transport, render plan, shared cache and analysis data). Not one unified engine. No renderer rewrite now.

## 1. Current state (verified in code, 2026-11-04)

### 1.1 Preview (video, interactive)
| Part | File(s) | What it does |
|---|---|---|
| Engine and frame loop | `src/renderer/src/preview/engine.ts`, `compositor.ts`, `active.ts`, `fit.ts` | Composes panels per frame; follows the shared clock |
| WebGL effects and transitions | `src/renderer/src/preview/filtergl.ts`, `transitiongl.ts` | Shader versions of the FFmpeg look and transitions (the candidate base for a future shared compositor) |
| Media | `src/renderer/src/preview/decoders.ts` | HTML media elements / image decoders; `PRELOAD_PANELS = 16` |
| Clock | `src/renderer/src/preview/clock.ts` | While playing, the AudioContext output clock (per the file's header comment) |
| Preview audio | `src/renderer/src/preview/audio.ts`, `loudness.ts` | Browser Web Audio mixer; `MAX_PANEL_CHANNELS = 16` panel audio channels |
| Quality ladder | `src/renderer/src/preview/quality.ts` | Full / Half / Quarter / Auto (drops a step on dropped frames) |
| Captures | `src/renderer/src/preview/capture.ts`, `sceneShots.ts` | Composition stills for thumbnails (protected-aware) |
| Monitors | `monitor.ts`, `monitorPainter.ts` | Scope/monitor painting |

Preview is 8-bit SDR. It uses Canvas2D and WebGL, HTML media elements and the AudioContext clock. It never writes project state.

### 1.2 Export (video, offline)
| Part | File(s) | What it does |
|---|---|---|
| Batch renderer | `src/main/render.ts` (`renderBatch`, `checkInputs`) | Builds segments, stitches, composes the final file, reports `onTiming` per stage |
| Graph builders | `src/main/graphs.ts` (`framedGraph`, `joinGraph`), `sceneGraph.ts`, `txgraph.ts` (`shapedGraph`), `segmentGraph.ts` (`segmentKey`, `segmentPicture`), `bgSegments.ts` | FFmpeg filter graphs for scenes, transitions, clip segments and backgrounds |
| Segment cache | `src/main/render.ts` + `segmentGraph.ts` (keys), render cache dir (`renderCacheDir`) | Encoded per-segment clips reused between renders; keyed by content signatures |
| Audio mix | `src/main/mix.ts` (`adelay` + `amix`), `src/main/mixGraph.ts` (`masterFilters`, loudness limit 0.891, `integratedLufs`) | Places audio clips at their arranged times and mixes them in FFmpeg |
| HDR | `src/main/hdr.ts` | HDR10 (PQ) and HLG BT.2020 export |
| Scheduling | `src/main/scheduler.ts` (budgets: threads, memory, encoder sessions) | NVENC sessions are hard-coded to 3 (see architecture readiness) |
| Shared math | `src/shared/montage/txmath.ts`, `kfVisual.ts`, `panelCrop.ts`, `filters.ts` (`ffLook`) | Transform, keyframe, crop and look maths used by both sides where possible |

### 1.3 DAW audio service (audio engine)
- Native JUCE 9 service in its own process (`native/audio-service`), versioned named-pipe protocol, current-user ACL (ARCH-1 / B7a).
- Main-process side: `src/main/audioPump.ts`, `audioPeaks.ts`, `audioDecode.ts` (decode to stereo today, see the channel-layout plan in 1.6.6).
- Real-time audio thread never depends on the renderer or the preview clock (DAW addendum v2).

### 1.4 Where the two sides already agree (and where they do not)
- **Shared today:** both sides import the shared layer (`src/shared/montage/`: `panelCrop.ts`, `transitions.ts`, `txmath.ts` and others are used by `preview/compositor.ts`, `preview/engine.ts` and by `main/graphs.ts`, `main/txgraph.ts`, `main/render.ts`). Both read the same project model.
- **Differ today:** (a) preview is 8-bit SDR, export can do HDR10/HLG; (b) preview audio is a browser mixer, export audio is FFmpeg `amix`; (c) WebGL (`filtergl.ts`, `transitiongl.ts`) and FFmpeg graphs implement the same look with separately written shader and filter code, so parity is maintained by tests, not by a single implementation.
- Known differences are recorded as documented exceptions in [parity-results.md](../benchmarks/parity-results.md), not hidden.

## 2. Target: Mirage coordinator over two engines

```
            Mirage coordinator (main process: sole security owner)
   timing model | transport | render plan | shared cache + analysis | scheduler.ts budgets
          |                                   |                              |
   Video engine (preview + FFmpeg export)   Audio engine (JUCE service, own process)
   - preview: Canvas2D + WebGL, HTML media  - playback clock authority (when appropriate)
   - export: FFmpeg graphs, segment cache   - offline mix render, device-free
```

Coordinator responsibilities (no new code in this task):
- one timing model (rational frame rates, sample positions, tempo map) shared by both engines (`docs/spec/2026-11-04-timing-model.md`);
- transport: play, seek, scrub and the single clock the preview follows;
- render plan: the description both engines consume (today implicit in `renderBatch` inputs and the preview arrangement);
- shared cache and analysis data (peaks, loudness, signatures) with per-profile ownership;
- budgets from the existing `scheduler.ts`.

## 3. Audio mix-path migration (requirement 6)

Each step ships behind a flag, has parity tests (section 5) and keeps the previous path as fallback.

| Step | Release | Change | Exit criteria |
|---|---|---|---|
| 0 (now) | 1.6.4 | Preview: browser mixer. Export: FFmpeg `adelay` + `amix` | Baseline measured by the audio parity tests |
| 1 | 1.6.5 | Music projects render through the audio service (offline WAV, device-free) | Music WAV twice byte-identical; matches playback (DAW-B10a journey test) |
| 2 | 1.6.9 | Combined projects: the audio service is the clock master; preview audio and export mix are rendered by the service | Preview/export audio offset within 1 ms; loudness within 0.5 LU |
| 3 | 1.6.20 | All projects: preview audio and export mix move to the service; browser-audio preview mixer and FFmpeg `amix` retired | All parity tests pass for the fixture set; fallback flag removed only after one release of use |

Risks to list and track per step:
- **Panel audio count:** preview plays 16 panel audio channels (`MAX_PANEL_CHANNELS`); `MAX_PANELS = 64` in the model. The service must not impose a lower limit than the model.
- **Loudness normalisation parity:** export normalises with `masterFilters` (limiter at 0.891, loudness target); the preview meter uses `loudness.ts`. Both must measure the same program.
- **Protected media:** protected audio is decoded only in an unlocked session and never written to plaintext temp files outside the protected-media lifecycle. The service receives sample data, never keys.
- **Startup cost:** the service starts lazily; a video-only project never starts it (ENG-A resource tiers).
- **Channel layouts:** stereo today; 1.6.6 introduces the layout registry. Mix paths must take channel count from the render, not a constant (SCALE-FORMATS addendum).

## 4. Future shared compositor (requirement 8): NOT AUTHORIZED

**Status: design only. Implementation is not authorized.** The owner decides after the benchmark report (1.6.25 rerun; the GPU prototype decision point is after 1.6.9 per the engine-architecture addendum). The decision follows the engine decision gate in `architecture-readiness.md`.

### 4.1 Idea
One render description (intermediate representation, IR) consumed by both preview and export. The candidate is an offscreen WebGL path grown from `filtergl.ts` and `transitiongl.ts` that renders frames and feeds them to FFmpeg for encoding. FFmpeg stays for decode and encode, and as the CPU and HDR fallback.

### 4.2 Why it is only a candidate
- 1.6.18 colour, 1.6.19 effects and 1.6.22 masks would otherwise be written twice (WebGL preview and FFmpeg graph).
- Video masks, paint and retouch are awkward as FFmpeg graphs.
- It could also cost preview/export agreement if the GPU path differs from FFmpeg. Parity tests are the gate.

### 4.3 Open questions (must be answered by measurement before any decision)
| Question | Why it matters | How to answer |
|---|---|---|
| HDR and 10-bit | Preview is 8-bit SDR; export has HDR10/HLG | Chromium HDR canvas support on the test matrix |
| GPU determinism | Same frame on two GPUs/drivers may differ | Tolerance per op (SA rules), not bit-identity |
| Readback bandwidth | Frames read from GPU to feed FFmpeg | Measure readback MB/s at 1080p and 4K |
| Machines without GPU | GPU path must never be required | Keep FFmpeg path; test on no-GPU machine |
| Texture size | Tiles above the GPU texture limit | Query per GPU; record in the limits register |

### 4.4 Decision gate
Follows the template in `architecture-readiness.md` (measurement, criteria first, alternatives including "keep current", smallest prototype behind a flag, results on integrated-GPU and no-GPU machines, fallback path, owner recommendation).

## 5. Measurement tools and parity (what this task delivers)

- **Benchmarks:** run in the app, not headless (the headless render path cannot load in the test runner, see `test/bench/renderBench.test.ts`). Script: `planning/app/checks/arch3-bench.mjs` (after `npm run build`), which runs the app's own benchmark on the isolated test instance. Results: [render-baseline.md](../benchmarks/render-baseline.md) and `.json`. Peak memory, cache hit/miss, preview fps and scrub latency are not yet measured (see the results file).
- **Parity:** Preview frame vs exported frame at the same time, in the app, with the H1 helper: `planning/app/checks/arch3-parity.mjs`. Results with the known differences: [parity-results.md](../benchmarks/parity-results.md). Audio parity (offset, loudness) is not measured yet.
- **Gate used now (H1, unchanged):** mean absolute difference < 3/255 over the compared region. Max difference and pixels over 8/255 are recorded. Known differences stay visible as open items, not hidden by the gate.
- **Planned tolerances (not yet applied to the gate):** frame SSIM >= 0.98 on the fixture set; audio offset <= 1 ms and loudness <= 0.5 LU between preview and export mix.

## 6. Relation to other work
- `ARCH-1` (timing authority, protocol v2, pipe ACL) and `ARCH-2` (analysis model) are the 1.6.5 deliverables this spec depends on.
- ENG-A (visual operation registry, render plan, colour/alpha conventions) defines the render-plan IR that a future compositor would consume.
- CC-10 and the 1.6.25 benchmarks reuse the parity suite; they must not fork it.
- Live Studio (1.7.x) reuses the WebGL compositor code only through the VOR realtime backend, never the offline FFmpeg renderer.

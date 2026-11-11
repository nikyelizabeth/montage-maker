# Render architecture: graph, cache, planner, service (ARCH-render-graph-and-planner, 3514n)

Status: design + measured prototypes (2026-11-11, claude-opus). Decision record: [ADR-004](../adr/ADR-004-render-graph.md).
Evidence: [render-proto-results.md](../reports/render-proto-results.md) (prototype `planning/app/checks/render-proto/`, not shipped),
[media-cache-intermediate.md](../../docs/benchmarks/media-cache-intermediate.md) (3514k), backend registry `src/shared/codecBackends.ts` (3495u2).
Serves both runtimes from the north star (3514q): the offline export and a future live runtime read the same graph description.

## 0. What exists today (verified in `src/main/render.ts`)
The export is already a content-addressed graph with three cached levels. This design names it and extends it; it does not replace it.

| Level | Node | Cache key (today) | Where |
|---|---|---|---|
| 1 | Clip segment: one clip at panel size, exact frames (x264 CRF 18, FFV1 in public-safe) | `segmentKey`: source path + size/mtime signature, look, frames, fit, crop, remap, in-point, fps, encoder tag, `SEGMENT_VERSION` | `segmentGraph.ts` |
| 2 | Lane: segments of one panel joined by stream copy | not cached (rebuilt by `concatCopy`, cheap) | `render.ts` `laneFilesFor` |
| 3 | Scene composite (multi-scene only): picture-only, final encoder | `sceneKeyOf`: segment keys, rects, offsets, flips, opacity, bg, frame look, quality, format, HDR meta, `SCENE_VERSION` | `render.ts` `compositePlan` |
| 4 | Final file: single scene = compose + encode + audio copy in ONE ffmpeg; multi-scene = concat copy (+ one overlay/cut/split encode) | none | `render.ts` `renderBatch` |

Cache: `renderCacheDir()`, 8 GB cap (`CACHE_CAP_BYTES`), LRU by mtime (`utimes` on hit), crash-safe by `.part` file + validate + rename,
protected content in the job's private folder only (`renderDirs`, never the shared cache). Audio is rendered separately (`renderAudio` / `mixAudio`)
and copied into the final file.

Gaps against the goal: (a) single-scene exports have no level-4 cache, so an audio-only edit re-composes and re-encodes everything;
(b) several deliverables are separate jobs, each composing again; (c) the planner (`ExportEstimate`) estimates time but never picks a cheaper
strategy or says why; (d) compose and encode are fused in one process, so a frame consumer other than FFmpeg's encoder has no interface.

## 1. Codec-neutral render interface (contract only)
`RenderSink` describes what the renderer hands to any consumer; consumers declare what they accept and the planner matches them.

```
FrameStream  { width, height, fps: Rational, pixel: 'yuv420p'|'yuv420p10'|'rgba8'|'rgba16', alpha: boolean,
               colour: { primaries, transfer, matrix, range }, hdr?: HdrMeta, vfr: false, surface: 'cpu'|'d3d11'|'cuda' }
PcmStream    { sampleRate, layout (channel layout registry), format: 'f32'|'s16', frames }
SinkCaps     same fields as sets of what the consumer accepts + maxSide (outputLimits) + backend id (codecBackends)
```
- Encoder backends (3495u2 registry), frame serving (§6), Spout (3514p) and hardware outputs are all `Sink`s.
- **Execution stays fused** when the sink is an FFmpeg encoder: the measured process boundary (raw yuv420p pipe, 1080p, 16 panels) costs
  **+27 % wall and +65 % CPU** for a bit-identical file. The interface is a type contract and a planner input, not a mandatory pipe.
  A pipe/shared-memory boundary is used only for sinks that are not FFmpeg (frame serving, Spout, live output).
- `vfr` is false for every sink: the timeline is constant-rate; VFR sources are conformed at the segment level (unchanged).

## 2. Render dependency graph + incremental rendering
Nodes (each has a content key = hash of its inputs' keys + its own parameters + engine version):

```
source ─▶ segment (decode+look, per clip) ─▶ lane (concat) ─▶ scene composite ─▶ picture stream ─┬─▶ mux ─▶ deliverable
                                                         background/text/overlay nodes ─┘          │
audio clips ─▶ mix (FFmpeg amix / audio service) ─────────────────────────────────────────────────┘
```
- An edit invalidates only nodes whose key changes: audio edit ⇒ mix + mux only; one panel ⇒ its segments, its scene composite and
  everything downstream; a bitrate/quality change ⇒ the picture stream (scene composites carry quality today, see §8).
- New node: **picture stream** (level 4, picture only, keyed `pictureKey` = scene keys + overlays + cut + split + format + encoder + quality).
  Measured: audio-only edit **54 ms remux vs 3.8 s full** (16 panels, 20 s, 1080p), video bit-exact, audio bit-exact. Cost: one extra
  stream copy per export (~50 ms) and the picture stream kept in the cache (≈ output size).
- Rejected node: **one-panel patch** over a cached master (overlay the changed panel): bit-exact on a plain grid but only **1.16×**, and
  wrong whenever a look crosses panel edges (gutters, shadows, scene frame look, transitions, show-through). Not worth the risk.

## 3. Content-addressed frame/segment cache
- Keys: SHA-1 over a newline-joined list (today's form) of source signature (`size|mtime`, protected: per-session), time range in frames,
  decode/effect parameters, encoder tag, and a per-node version constant (`SEGMENT_VERSION`, `SCENE_VERSION`, `JOIN_VERSION`, new `PICTURE_VERSION`).
- Deterministic-effect rule: a node may be cached only when its output is a pure function of its key on this build. Non-deterministic or
  hardware-dependent steps (NVENC/QSV encodes, GPU effects) include the encoder/device tag in the key (today's `segmentCacheTag`) so a
  different device never reuses them. x264/FFV1 outputs were verified deterministic for a fixed thread count (prototype, every row).
- Limits: one shared cap (8 GB today) for all levels; eviction least-recently-used by mtime; picture streams evicted before segments
  (they are cheapest to rebuild from cached scene composites). Frame-level caches are **not** added: 3514k/3514kb measured that the
  `<video>` H.264 proxy beats an in-app frame cache by ~6.5× for scrubbing, and decoded frames for export are not reused across exports.
- Crash safety: unchanged pattern (`.part` → validate frame count/duration → rename). A stale `.part` is never read and is removed by
  `removeRenderParts`. Protected content: private folder only, removed with the job (unchanged; the planner marks reuse `private`).
- Lossless master (level 4 alternative): **not adopted.** 200 MB per 20 s at 1080p (x264 qp0; FFV1 209 MB) = ~600 MB per minute;
  a re-encode from it is only 1.37× faster than recomposing from cached lanes and costs the same CPU. Revisit only for compose-heavy
  projects (HDR tone map, many transitions/effects) where compose dominates — to be measured on such a project first.

## 4. One render, many deliverables
- Same picture, N outputs (master + 720p small + 9:16 crop + captioned): one compose, `split=N`, N encoders in one FFmpeg.
  Measured **9.2 s vs 12.3 s (−26 % wall, −24 % CPU)** for 4 outputs, every output bit-identical to its separate export.
  Peak memory **2.2 GB vs 1.1 GB** ⇒ the planner only shares when the estimate fits in 60 % of free memory, else one after another (today).
- From a lossless master instead: 9.6 s + 2.3 s to write the master — no win over the shared compose.
- Captioned vs clean: the caption burn is a per-output filter after the split (same as the crop/scale rows).
- Different pictures (e.g. a vertical *re-layout*, not a crop) are different graphs: separate deliverables, segment cache shared as today.

## 5. Render planner
Prototype: `planning/app/checks/render-proto/planner.mjs` (8 tests). Inputs: deliverables with `pictureKey`/`audioKey`/container, the
cache index, free memory/disk, protected flag, measured priors (`ExportEstimate` stage records). Output per deliverable: strategy +
seconds + one plain reason:

| Strategy | When | Reason shown (Export window "Why this?") |
|---|---|---|
| copy | picture, mix and container unchanged | "Nothing changed since the last export: the finished file is copied." |
| remux | picture unchanged, mix or same-family container changed | "Only the sound changed: the picture is reused, nothing is re-encoded." |
| shared | ≥ 2 outputs to compose and memory allows | "4 versions are made from one pass over the panels." |
| full | otherwise (segment + scene caches still apply) | "The picture changed, so the video is rendered." / low-memory reason |

Smart remux of *sources* (stream copy when no edit touches the picture) is 3514f's job; the planner calls it as one more strategy when it lands.
Disk: the planner adds the picture stream to `batchSpace` (role `cache`); if space is `insufficient` it plans without keeping it.

## 6. Local render service (design only; security review required before any build)
- Purpose: frame serving to user-installed encoders and future integrations ("frame N as RGBA16", "next N audio samples").
- Shape: versioned protocol (`v1`), **loopback only** (127.0.0.1 / named pipe with current-user ACL like the audio service), per-session
  random token, **read-only** (render + read, never edit the project), opt-in per project, off by default, closes with the job.
- Protected media: never served (refuse with a reason) unless a future security policy says otherwise — that would be a new security
  policy ⇒ owner. Rate/size limits per request; no file paths in replies.
- Uses the §1 interface; the measured pipe cost (+65 % CPU vs fused) is acceptable for external consumers only.
- New IPC/network surface ⇒ senior-engineer review of a written design + manager gate before code. Proposed task, not queued.

## 7. Later research notes (no work planned)
- Render across the user's own computers: needs authenticated transfer of media (protected media must not leave the machine unencrypted),
  font/plugin/effect parity per node (engine version in every key already), deterministic encoders per node (x264/FFV1 yes, NVENC/QSV no —
  device tag in key), and a merge step that is stream copy only. Scene composites are the natural unit (already independent files).
- Content-aware compression: per-scene CRF from complexity (scene composites already encode separately). Research level only.

## 8. Notes for the build tasks
- Built (3514na, 2026-11-11): picture stream + remux + planner strategy/reason (`src/main/pictureKey.ts`, `render.ts` `viaPicture`,
  `exportStrategy`). Overlay projects are estimated 'full' (overlay key needs the drawn images). Report: planning/reports/PERF-export-picture-stream-cache-remux.md.
- Built (3514nb, 2026-11-11): shared compose engine — `src/main/sharedOutputs.ts` (split=N graph + per-output filter/encoder),
  `render.ts` `sharedComposeArgs` + `BatchHooks.versions` (single-scene, no equal parts, CPU encoder, memory guard `shareFits`; else one
  after another), planner `groupDeliverables` / `sharedStrategy` / `variantFilter` in `shared/estimate.ts`. Re-measure with product args:
  4 versions −35 % wall, −29 % CPU, bit-identical (planning/reports/shared-compose-bench.md). Request/jobs/UI: 3514nbb.
- Keys of existing nodes must not change (existing caches stay valid); the picture stream is a new key family (`picture_*`).
- Scene composites include `quality` in their key. Keeping a lossless composite to make quality changes cheap is the rejected master idea.
- Every promoted change keeps today's path as the fallback and proves identical frames with decoded-MD5 tests.
- Owner rules carried: no export default change, no project format change, protected media never in the shared cache, video-only projects
  never start the audio service, RT audio unaffected (export runs in main/worker processes only).

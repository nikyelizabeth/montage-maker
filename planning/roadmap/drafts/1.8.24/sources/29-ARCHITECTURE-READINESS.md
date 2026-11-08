# Montage Mirage - architecture readiness (living document)

Started 2026-11-04 18:30 PT from the owner's "future engine / 32K / hardware AI" requirement. Update it whenever a constraint is found, removed or measured. Three columns always kept apart: THEORETICAL (architecture allows it), PLANNED (on the roadmap), TESTED (measured on named hardware).

## Targets
- Canvas/project up to the 32K class (~30,720-32,768 px wide, height from the project); 4K/8K/16K on the way. High bit depth (10/12/16-bit, float), HDR (PQ/HLG), wide gamut, VFR, huge multi-panel and image-sequence projects.
- Local GPU AI: super-resolution (photo, video, frames, animation, layers, restoration), frame interpolation; no mandatory paid service, SDK licence or cloud account.
- Works on CPU-only and integrated-GPU machines (slower, proxies, lower preview), scales on workstations.

## The seven stages (each has its own limit; never assume they match)
1 project/canvas dimensions - 2 source import - 3 timeline editing - 4 interactive preview - 5 full-resolution image processing - 6 offline rendering - 7 encoding/delivery.

## Constraints found (2026-11-04)
| Constraint | Where | Stage | Status / action |
|---|---|---|---|
| RES_MAX = 8192 for export resolution | src/shared/outputLimits.ts | 7 (applied as a general cap) | Make it a per-encoder/per-format limit; project canvas has no 8K ceiling (SA2/SA3) |
| Hardware H.264 capped at 4096 | outputLimits.ts (correct: NVENC H.264 4096x4096) | 7 | Keep per codec; HEVC/AV1 hardware up to 8192x8192 on supported GPUs |
| Stills pixel limit 0x3fff^2 (~268 MP) | src/main/images.ts (sharp limitInputPixels) | 2,5 | Raise per job with streaming/tiled libvips processing and memory checks (32K x 18K = ~604 MP) |
| Extract max size 16384 | src/shared/extract.ts | 2 | Review for capture/stills |
| FFmpeg per-frame size check (~268 MP, av_image_check_size; verify in our build) | FFmpeg | 5,6,7 | 32K frames must be tiled/segmented through FFmpeg; 16K (15360x8640, 133 MP) fits |
| GPU texture size (commonly 16384 on D3D11/WebGL2; verify per GPU) and Chromium canvas area limits | renderer preview, future GPU backend | 4,5,6 | Tiles above the texture limit; preview always proxy-sized |
| NVENC concurrent sessions hard-coded 3 | src/main/scheduler.ts | 6,7, live | NVIDIA SDK 12.2 note: 8 sessions per system on GeForce; read limits per driver/vendor, record in limits register |
| ONNX Runtime uses WASM (CPU) only | src/main/index/ortRuntime.ts | AI | Add GPU execution providers in 1.6.12 with CPU fallback |
| Frame memory at 32K (32768x18432): RGBA8 ~2.4 GB, RGBA16F ~4.8 GB, RGBA32F ~9.7 GB per frame | arithmetic | 5,6 | Never assume a whole frame fits in VRAM; out-of-core tiles + streaming I/O |
| Byte/size arithmetic | everywhere | all | Use safe 64-bit-range checks for w*h*bpp (exceeds 2^31 above ~22K x 22K RGBA8) |

## Delivery reality (verify per format before claiming)
- Hardware encode: H.264 4096; HEVC/AV1 8192 on supported NVIDIA (AV1 encode on Ada+), AMD/Intel similar 8K class; nothing hardware-encodes 16K/32K today.
- Software codecs: codec levels cap practical sizes (HEVC ~8K class; AV1 levels reach the 16K class); 32K delivery = image sequences (EXR/TIFF/PNG, tiled where useful) or professional intermediates, plus downscaled deliverables.
- So 32K is an OFFLINE workflow (proxies for editing, tiled rendering, image-sequence output), never "real-time 32K".

## AI acceleration plan (hardware-first, licence-clean)
- Runtime: ONNX Runtime (MIT) as the common interface. Windows: Windows ML / vendor execution providers where available (DirectML is in maintenance; Windows ML is its successor and can supply vendor EPs such as NVIDIA TensorRT-RTX and AMD MIGraphX on Windows 11 24H2+), DirectML as the broad fallback, CPU always. Optional ncnn + Vulkan backend for cross-vendor GPU (incl. older cards, Linux). CUDA/TensorRT bundled only if redistribution terms allow; otherwise use what the OS/driver provides.
- Models: manifest per model (licence + redistribution verified, inputs, scale, tile size, overlap/receptive field, precision fp32/fp16/int8, VRAM per tile, temporal or not). Candidates to verify: Real-ESRGAN family (BSD-3-Clause code; weight terms to check), RIFE-like and FILM-like interpolation (licences to verify), classic optical-flow interpolation as a no-model CPU fallback.
- Jobs: tiled with overlap and seam blending, chunked video, resumable from checkpoints, VRAM-aware tile size, thermal/power aware, background priority (never above real-time audio or live output), outputs as new derived assets/layers (non-destructive), labelled "AI-enhanced / AI-generated" (never "recovered detail").
- Frame interpolation: derived clip with generated frames flagged; originals preserved; timestamps from timebase.ts (VFR handled by timestamps); scene-cut detection; occlusion/artifact controls; preview of generated frames; audio kept in sync (retimed only for speed changes); separate from game frame generation (DLSS FG is not used or assumed licensed).

## Licence categories (keep separate)
GPU hardware capability / OS or driver API (DirectX, Vulkan, Windows ML) / open runtime (ONNX Runtime, ncnn) / independently licensed model / proprietary vendor SDK (redistribution terms) / paid cloud service / codec or professional-format licence. Owning a GPU grants none of the SDK, model or codec rights. Optional licensed integrations plug in as adapters; core features never depend on them.

## Engine evolution criteria
- GPU compositor: separate evidence-based decision after 1.6.9 (no automatic migration).
- 16K/32K offline pipeline (tiled render plan execution, out-of-core caches, image-sequence delivery): future work, needs an approved decision after the 1.6.25 hardware matrix.
- Shared GPU resource layer: start with per-engine budgets coordinated by resource tiers (SA3); revisit cross-process GPU sharing only with measured need; protected frames never shared across profiles.

## Track B process (owner-approved principle 2026-11-04 18:27)
Track A = the approved roadmap and queue (unchanged). Track B = this document plus bounded prototypes; it informs Track A, never interrupts it. Substantial changes still need owner approval.
- Every release PLAN task reads this document first and adds a short "Readiness check" to its report: does the release's design fit the targets below; any small design choice now that prevents a costly rewrite later (then build it in); any larger future need (then record an extension point here and defer).
- New constraints found by any task are added to "Constraints found"; measurements replace estimates in the TESTED column.
- Decision log below prevents repeating research: reopen a decision only when new evidence is recorded.

## Status vocabulary
IMPLEMENTED (in code, tested) / APPROVED (owner-approved, on the roadmap) / PROPOSED (written up, awaiting approval) / EXPERIMENTAL (behind a flag or prototype) / SPECULATIVE (idea only).

## Expensive-to-change decisions (make early)
| Decision | Status | Where |
|---|---|---|
| Frame/sample/tick timebase (integer, rational fps) | IMPLEMENTED | timebase.ts (B4, ARCH-1) |
| Audio IPC: separate process, versioned named-pipe protocol, current-user ACL | IMPLEMENTED | ARCH-1, B7a |
| Audio channel-layout model (no maximum, speaker roles) | APPROVED | 1.6.6 |
| Plugin process boundary (in audio service vs separate plugin host) | DECIDED 2026-11-05 (PLAN-1.6.8): separate plugin-host process; scanner is a third short-lived process | Design written 2026-11-05 (DAW-E1): docs/spec/2026-11-05-plugin-host-design.md; supersedes the ADR line that editors run in the service process |
| Visual-operation parameter model + capability levels | APPROVED | SA1 |
| Render-plan interface (tiles, precision, colour per stage) | APPROVED | SA2 |
| Colour/alpha conventions (linear compositing, premultiplied alpha) | APPROVED | SA3 |
| Asset ids, links, dependency graph, derived AI assets | APPROVED | SA4 |
| Project serialization: versioned format, migrations, optional sections | IMPLEMENTED for video/music sections; extended by SA4 | model.ts, migrate.ts |
| Cache ownership: per profile, protected caches in private storage | IMPLEMENTED (render/peaks); generalised in SA3/SA4 | privateRender.ts, peaks cache |
| AI tool interface + permission boundaries | APPROVED | 1.6.12-1.6.13 (built on the assistant operation schema) |
| Resource tiers and engine lifecycle | APPROVED | SA3 |
Deferred with extension points (no work now): 16K/32K offline pipeline, shared cross-process GPU resources, WebGPU/native renderer, object audio authoring, licensed Dolby/vendor SDK adapters, real-time AI in Live.

## Engine decision gate (template, reused for every engine change)
1 Real limitation shown by measurement (not "more advanced"). 2 Acceptance criteria written first (correctness, speed, memory, compatibility, security, maintenance). 3 At least two alternatives compared, including "keep current". 4 Smallest representative prototype behind a flag. 5 Results against the criteria on the hardware matrix (incl. integrated GPU / no GPU). 6 Fallback and rollback path that keeps the old engine working. 7 Recommendation to the owner; adoption only on approval. The GPU compositor prototype follows this gate and its own separate go/no-go.

## Decision log
- 2026-11-04: specialised engines + Mirage core, not one engine (approved). JUCE 9 in-process service chosen; Tracktion rejected (licence). libobs rejected (GPL-2.0-only). Live = native engine + optional OBS control. Image Studio shares the operation registry. Commercial readiness last (1.9.x). 32K = offline tiled workflow. Local AI via ONNX Runtime / Windows ML / ncnn-Vulkan / CPU.

## Update 2026-11-04 (PLAN-1.6.6) - readiness check
- Design fits targets: 1.6.6 recording and mixer are per-track channel layouts (DAW-C1), audio-service recording (C2/C3/C5), and built-in processors with offline render (C8); none depends on the video renderer.
- Extension point recorded: recording capture writes bounded chunks to private storage with a take journal (C5), so a later 32K/out-of-core export can reuse it.
- Missing inputs found: docs/spec/2026-11-04-timing-model.md and docs/spec/2026-11-04-workspace-lifecycle.md are not in the repo yet; tasks 3320/3330/3380 stop if they are absent.
- Deferred, no work now: sidechain, VCA, macros (not in 1.6.6).

## Update 2026-11-05 (PLAN-1.6.8) - readiness check and plugin boundary decision
- Decision: plugins run in a separate plugin-host process (crash isolation), never in the audio service; plugin scanning in a third short-lived process; audio blocks exchanged through a bounded, non-blocking shared-memory handoff (a late host block is bypassed and counted as an underrun). Reason: plugins are untrusted and crash-prone; isolation is cheaper than recovering the audio service after a plugin crash. Cost to measure: per-block handoff latency (3530, 3560). Reopen only with measured evidence.
- Design fits targets: plugin latency and CPU use the ARCH-1 protocol fields (3560); automation uses the ARCH-2 model (3570); multichannel plugin I/O uses the layout registry from 1.6.6 (3530). None depends on the video renderer, so the 32K/out-of-core path is unaffected.
- Extension points recorded: plugin state is an opaque versioned blob (3540), so future formats can store new plugin state without a project migration; host-side audio blocks use the same shared-memory pattern as capture (3530).
- Constraint found: the handoff adds at least one block of latency per hosted plugin unless the host runs ahead; PDC (3560) must include it.
- Deferred, no work now: CLAP, AU (macOS), LV2 (Linux) staged only, labelled planned/untested (3510); MIDI Clock/MTC sync, object audio, GPU plugin rendering.

- 2026-11-05 (DAW-E1): plugin process boundary confirmed: separate plugin-host child of the audio service, scanner a third short-lived process, shared-memory handoff with bypass-on-late/crash. Reason: crash isolation of untrusted plugins; no evidence against it yet (handoff cost to be measured in E3/E6). Design: docs/spec/2026-11-05-plugin-host-design.md. Format licences were not fetched.

## Open research questions
HDR/high-bit-depth preview in Chromium; FFmpeg per-frame limit in our build; GPU texture limits across the test matrix; plugin-host process cost and latency; RIFE/FILM/Real-ESRGAN weight licences; WebGPU stability on the matrix; Windows ML provider availability on Windows 10.

## Update 2026-11-04 18:40 - end-to-end out-of-core plan (owner request 18:28)
Evidence key: [repo] verified in code; [doc] external documentation; [hyp] engineering hypothesis to verify.

### Bundled dependencies [repo]
ffmpeg-static ^5.3.0 (FFmpeg major version to confirm with `ffmpeg -version` in a task), sharp 0.35.5 requiring libvips >= 8.18.7, Electron ^45.1.0 (Chromium GPU limits per that version), ONNX Runtime used via src/main/index/ortRuntime.ts with the WASM provider only.

### Per-stage memory behaviour
| Stage | Whole frame in memory today? | Out-of-core path |
|---|---|---|
| Source decode (video codecs) | Yes: codecs decode whole frames [hyp, inherent to H.264/HEVC/AV1/ProRes] | 32K video sources are unrealistic; 32K sources are tiled stills/image sequences (tiled TIFF/BigTIFF read by region via libvips [doc-known libvips feature, verify]); video sources up to codec limits, scaled into the canvas |
| Still import | sharp loads within limitInputPixels 0x3fff^2 [repo] | libvips region/streaming reads, per-job pixel limit from preflight |
| Tile generation | n/a | Pull model: output tile -> required input regions (RoI) per operation |
| Effects/masks/compositing | Export path builds whole frames in FFmpeg graphs [repo] | Per-op RoI + halo; FFmpeg kept for frames under its size limit |
| Colour conversion | Per pixel | Tile-independent |
| AI inference | n/a (WASM only) | Tiles with overlap (receptive field), adaptive tile size from free VRAM |
| Frame interpolation | n/a | Flow estimated on a reduced-resolution pass, applied per tile with halo >= max motion; temporal window of neighbour frames cached as tiles |
| Intermediate storage | Segment cache stores encoded clips [repo] | Tile cache keyed by content hash + op versions; on-disk, per profile; protected in private storage |
| Preview | Proxy-sized frames [repo: preview quality, proxies] | Always proxy/tile pyramid; never full-res 32K |
| Final export: video | Encoders need whole frames [doc/hyp] | Video deliverables only up to encoder/codec limits (hardware 4096/8192 class; software codec levels) |
| Final export: stills/sequences | n/a | Tile-streaming writers (libvips tiled TIFF/BigTIFF, sequential PNG); EXR writing needs a separate library if required (libvips EXR save not assumed) [hyp] |
Rule: the output stage must stream tiles or rows to disk; no stage may assemble a full >16K frame in RAM unless preflight proves memory is available.

### Operation classes (declared in the SA1 registry)
1 per-pixel (colour, LUT, opacity, blend) - tile-independent. 2 neighbourhood (blur, sharpen, feather, resize, AI SR) - tile + halo sized from the op's footprint/receptive field. 3 geometric (transform, rotate, perspective, crop) - RoI mapping to source regions. 4 global-statistics (auto-levels, histogram, tone-mapping analysis) - reduced-resolution analysis pass, then per-tile apply. 5 temporal (interpolation, temporal denoise, stabilisation) - frame window + reduced-res motion pass + tiled apply. 6 whole-frame-only (most video encoders, some FFmpeg filters) - only below their limit; flagged in capabilities.

### Early protection (cheap, now)
- Render plan carries RoI/halo per stage and op class (SA1/SA2).
- Sizes and strides as checked 64-bit-range integers; preflight computes RAM, VRAM and disk per job before starting.
- Resumable renders: manifest of completed tiles/frames keyed by content hash; restart continues.
- Capability register (vendor specification / detected / tested) in hardware.ts data, not hard-coded constants.
- Encoder sessions allocated on demand with failure handling: a published per-system limit (NVIDIA SDK 12.2 note: 8 per system on GeForce [doc]) is a ceiling, not a guarantee; other apps may hold sessions; on allocation failure fall back (another hardware encoder, then software) with a notice.

### Disk and cache reality [arithmetic]
32768 x 18432 RGB 16-bit uncompressed = ~3.6 GB per frame; 300 frames = ~1.1 TB. Preflight must check free space and offer compressed intermediates (lossless TIFF/PNG compression) or reduced deliverables.

### AI backends by job type [hyp unless marked]
Interactive small jobs: GPU via Windows ML/vendor EP or DirectML; batch upscale/interpolation: best detected backend with tile scheduling; cross-vendor/older GPUs/Linux: ncnn + Vulkan; always CPU fallback. Automatic choice from a short calibration run (speed, memory) per backend/model, cached; advanced users can override. Licence review status: Real-ESRGAN code BSD-3-Clause [doc], weights: no separate licence statement found - REVIEW REQUIRED; RIFE-like, FILM-like: NOT REVIEWED; ncnn, ONNX Runtime: verify licences before bundling.

### Quality and parity criteria (per op, not bit-identical across drivers)
Deterministic ops: tiled vs untiled reference max channel diff <= 1/255 (8-bit) or documented float tolerance; seams: no visible discontinuity (boundary gradient check); colour: mean deltaE2000 <= 1, max <= 3 on reference charts; HDR: PQ/HLG code values within tolerance, metadata preserved; alpha: premultiplied round-trip tests; bit depth: no quantisation below the working depth; Preview vs Export: ARCH-3 suite thresholds; same machine + same backend: bit-identical re-runs; AI/interpolation: reference-set metrics (PSNR/SSIM plus perceptual metric) and temporal-flicker checks, documented per model; real projects + synthetic fixtures.

### Decisions needing separate owner approval (not started)
16K/32K offline render pipeline (tile executor, tile cache, streaming writers); adoption of the GPU compositor (existing go/no-go); a shared cross-process GPU resource system; bundling any AI model weights or vendor runtimes after licence review; an EXR writer dependency.

## Platform quality constraints (owner-approved 2026-11-05, ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt)
- Every new persisted format has a formatVersion, preserves unknown fields where possible, migrates atomically with a backup, and refuses newer versions safely (PQ-2).
- New user-facing text goes through the i18n layer once it exists (1.6.7); new CSS uses logical properties (PQ-3).
- New processes/workers register with the crash/diagnostics layer; logs never contain media, keys, tokens or protected names (PQ-1).
- New workspaces/panels ship help pages and onboarding steps (PQ-4).
- Platform-specific code stays behind interfaces; macOS/Linux builds must keep compiling in CI where enabled (PQ-5).

## New-feature constraints (owner-approved 2026-11-05 22:19, ADDENDUM-FEATURES-2026-11-05.txt)
- One shared media-analysis cache (scenes, beats/key/chords, transcripts, faces/objects, tracking) keyed by content hash + analyser version, per profile, encrypted for protected profiles; every analyser registers there (NF-1..8).
- Automated editors (Auto Montage, text-based editing, AI actions, extensions) produce ordinary operations through the operation registry with preview + undo; no private side paths.
- The operation registry is the future extension API surface: keep it versioned and permission-tagged (NF-11).
- Export pipeline must support a persistent multi-job queue and multiple outputs per timeline (NF-9).

## Suite-first order (owner 2026-11-06, OWNER-REORDER-2026-11-06.txt)
Shared foundations are built once for the whole suite and must expose suite-wide interfaces from the start: colour (1.6.13), effects (1.6.14) and compositing (1.6.15) serve Video, Image Studio and Live Studio; the capture engine (1.6.12) serves Capture, Library and Live Studio; the AI foundation + analysis cache (1.6.11) serves every studio; Documents (1.6.10) serves lyrics, scripts, captions and the teleprompter. 1.6.16 is a no-new-features stabilization release.

## Mixer and audio constraints (owner-approved 2026-11-06, ADDENDUM-AUDIO-MIXER-2026-11-06.txt)
- One mixer engine and channel-strip model shared by Music Studio, Video audio, Combined projects and Live Studio; buses support role tags (dialogue/music/effects) for DME stems.
- Every processor (built-in or plugin) reports latency and gain reduction where applicable, supports bypass and automation, and is real-time safe.
- Snapshots/mix versions are a project-level, versioned (PQ-2) structure; AI mix suggestions go through the operation registry with preview and undo.

## Web readiness (owner 2026-11-06 03:46: the suite will likely become web-hosted later, e.g. on AWS; FP-34)
Cheap rules for all new work so a later web edition is possible without a rewrite (no web work is scheduled now):
- Keep product logic (models, operations, render plans, timelines, mixer graph descriptions, documents) in pure shared TypeScript with no Electron/Node imports; Electron-only code stays behind interfaces.
- Platform services behind interfaces: storage/files, crypto + key storage (OS keyring today; a web edition needs client-side/end-to-end encryption so a server never sees protected content), job execution (local today; remote render workers later), capture, audio/MIDI devices, notifications, updater.
- IPC calls are typed request/response contracts (serialisable, versioned) so they could run over a network transport later; no passing live objects or file handles through product logic.
- Render plan IR and the job queue stay executor-agnostic (local FFmpeg/GPU today; a cloud worker could execute the same plan later).
- Media references are ids + resolvers, never raw absolute paths inside product logic.
- Native-only capabilities (JUCE real-time audio service, VST3/OpenFX plugin hosting, low-latency monitoring, desktop capture, local AI runtimes) are declared as capabilities with "desktop only" status, so a web edition can show a reduced or companion-app mode honestly.
- Document model changes keep collaboration possible later (stable ids, operation-based edits), without building collaboration now.

### Web + desktop direction (owner 2026-11-06 03:49: "web based plus desktop")
Target model (not scheduled; after 1.0): one shared core, two front ends.
- Desktop app: the full product (native audio engine, plugins, capture, local AI, offline), as today.
- Web app: hosted UI built from the same React/shared code; cloud services for accounts, sync, sharing/review, storage and render workers.
- Desktop as companion: when installed, the web app can use the local engine (real-time audio, VST3, capture, local AI, local files) through a paired, authenticated, origin-checked local channel (explicit user pairing, per-capability permission, no open localhost API).
- Same project format and ids on both; sync is operation-based so offline desktop edits merge later.
- E2E storage is the protected-content default: long-lived keys stay on user devices and the server stores ciphertext only. Separately authorized cloud jobs receive only short-lived scoped job keys and are never labelled end-to-end encrypted processing.
Rule for new work now: keep every feature runnable through the shared core + platform interfaces above, and mark which capabilities need the desktop/companion.

RH-3: see docs/adr/2026-11-06-cloud-processing-encryption-model.md. E2E storage processes on devices; Authorized cloud processing requires explicit per-job consent, isolated verified workers, scoped expiring keys, encrypted outputs and audit; Standard cloud is non-protected only and labelled not end-to-end. Unsupported protected processing fails closed. No web implementation or purchases authorized.

## Suite principles (owner 2026-11-06 04:03, ADDENDUM-SUITE-PRINCIPLES-2026-11-06.txt)
- SP-1: assets are identified by content hash + perceptual fingerprints; metadata is retained end to end; Library/search must meet 100,000-asset budgets.
- SP-2: one concept model and component family for layers, keyframes/automation, effects, presets, masks, history, snapshots and markers across studios (docs/spec/concept-model.md).
- SP-3: nondestructive by default; every derived result keeps a recipe AND its actual output, so it can be compared, reverted, relinked, frozen/unfrozen or regenerated; nondeterministic AI results are never assumed reproducible by replay (owner safeguard S2) (docs/spec/derived-assets.md).

## Pro workflow constraints (owner 2026-11-06 04:06, ADDENDUM-PRO-WORKFLOW-2026-11-06.txt)
- Universal creative timeline: every studio exposes its time-based items (clips, notes, automation, lyrics, subtitles, markers, camera/show cues) as events with stable ids on the common clock (ARCH-1/2), so a Production timeline view can show and sync them; never a second clock.
- Colour: one OpenColorIO-based colour pipeline for all studios (PW-2); no studio converts colour on its own.
- Interchange: timeline data maps to OpenTimelineIO concepts so OTIO/FCPXML/EDL/AAF adapters stay thin; unsupported items are reported, never dropped silently.
- Ingest: every copied media file keeps a verified checksum and its original metadata (SP-1).

## Production features constraints (owner 2026-11-06 04:17, ADDENDUM-PRODUCTION-FEATURES-2026-11-06.txt)
- Variations and languages: the project model supports derived versions with inheritance and per-item override flags (linked variations, language versions) on the operation log; never full project copies.
- Media model keeps projection (rectilinear/equirectangular/fisheye), stereo layout and spatial metadata fields from import onward, and GPU ops must not assume rectilinear mono frames (FP-36 compatibility).
- Source references keep timecode, reel, clip name and content hash so proxies can always be conformed back to originals (PF2-3).
- A subject is a first-class entity (PF2-8) that effects, masks, captions, audio cues and graphics can reference.
- Live engine sources are supervised by watchdogs with defined failover states (PF2-6).

## Target architecture (owner-approved 2026-11-06 04:28) - see ARCHITECTURE-TARGET-2026-11-06.md
That file is authoritative for the 12-part target, the status categories (TARGET / APPROVED IMPLEMENTATION / EXPERIMENT / PRODUCTION MIGRATION), the safeguards S1-S3 and the gates G-DATA, G-MIGRATE, G-MEDIA, G-GPU. Corrections to earlier wording: WebGPU means tested visual equivalence within tolerances, not identical output; OpenColorIO is the core of colour management, not all of it; shared memory does not imply zero-copy GPU transfer; an operation log is a basis for collaboration, not a solution; SQLCipher protects only the database, so blobs, temp files, indexes, backups and keys need their own model.


## Engine-gap constraints (2026-11-06 05:03)
- Any capture backend must satisfy the recording writer contract (docs/adr, 3412t): playable up to the failure point after kill/crash/disk-full/power loss; recovery on next launch; encrypted for protected profiles.
- All new text features use TextSpec; no studio draws text with its own layout code.
- Documents content enters the project only through the operation log; no editor-private persistence.
- Prototype order: GPU compositor (3699y0) -> text (3899y0) -> capture (4099y0) -> documents (4199y0).


### Suite principles implementation contracts (SP-2/SP-3,2026-11-06)
See docs/spec/concept-model.md and docs/spec/derived-assets.md. Reuse music commands/timebase/automation, VOR descriptions and Inspector registry; none alone is a universal operation executor. Actual derived outputs and recipes are durable; nondeterministic outputs cannot be discarded on the assumption of exact recreation. Existing project models stay authoritative until owner migration gates pass.

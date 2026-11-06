# Limits register (SA3)

Status: **register only. No limit is changed in 1.6.5.** Every hard limit found in code is listed with its value, reason, source and how it can be raised. Rule (owner 2026-11-04 17:41): limits come only from validated constraints, licences or explicit product policy, and every hard limit is recorded here.

Columns: **ID · limit · value · where · reason (and its status) · how to raise**. Evidence tags: [repo] verified in code; [doc] external documentation; [hyp] to verify; [todo] not yet measured.

Sources: `docs/spec/architecture-readiness.md` (stages 1–7, constraints table, out-of-core update 18:40), `docs/roadmap/ADDENDUM-SCALE-FORMATS-AI-2026-11-04.txt`.

## A. Product and project limits
| ID | Limit | Value | Where | Reason / status | How to raise |
|---|---|---|---|---|---|
| L-01 | Panels per layout | 64 | `src/shared/types.ts:37` `MAX_PANELS` [repo] | Product ceiling chosen for the layout designer and preview. Not a measured hardware limit. | Change the constant; the layout UI and auto-layout limits read it. Needs a preview and export test at the new count. |
| L-02 | Assistant digest panels | 12 | `src/shared/assistant/digest.ts:16` `MAX_PANELS` [repo] | Keeps the assistant's project summary short. **Different from L-01 with the same name**; not a conflict, but rename one when touched. | Change the constant (token budget). |
| L-03 | Panel audio channels in preview | 16 | Reported by the 2026-11-04 audit; **not located in this pass** [todo] | To confirm and cite the exact constant before any change. | Record the file and symbol first. |
| L-04 | Timebase sample rates | 44.1, 48, 88.2, 96 kHz | `src/shared/music/timebase.ts:24`, `src/shared/audioProtocol.ts:9`, `src/shared/audioDevices.ts:8` [repo] | Three copies of one list. Export PCM/FLAC already offers 192 kHz (`src/shared/audioQuality.ts:40–41`), so the lists disagree. Owner target: up to 192 kHz where the device supports it (1.6.6). | Single shared list; add 176.4 and 192 kHz after device tests. |
| L-05 | Clip audio decode layout | stereo | `src/main/audioDecode.ts` `decodeToStereo` (audit) [repo] | Decodes everything to stereo. Planned fix: decode to the clip's layout (1.6.6). | Channel-layout model (1.6.6). |
| L-06 | Audio export channels | AAC 8, PCM 8, FLAC 8, Opus 2, MP3 2 | `src/shared/audioQuality.ts:37–41` [repo] | Codec capability (Opus and MP3 are limited to stereo by the codec or the chosen encoder settings). Multichannel delivery planned for 1.6.9. | Per codec; check the codec's own channel rules before raising. |
| L-07 | Audio sample count | 2^40 samples | `src/shared/audioGraph.ts:16` `MAX_SAMPLE` [repo] | Integer-safe range for sample positions (about 6 years at 48 kHz). Validation bound, not a product limit. | Only if a longer timeline is ever needed. |
| L-08 | Music timebase caps | `MAX_TICKS`, `MAX_TEMPO_EVENTS`, `MAX_SIG_EVENTS` | `src/shared/music/timebase.ts` [repo] | Values **not recorded in this pass** [todo]. | Record values, then decide. |
| L-09 | Hardware encoder sessions per vendor | NVENC 3, QSV 2, AMF 2; default 2 | `src/main/scheduler.ts:30` `SESSIONS` [repo] | Hard-coded. NVIDIA SDK 12.2 note: 8 sessions per system on GeForce [doc]; a ceiling, not a guarantee; other apps may hold sessions. | Read the limit from detection per vendor and driver; allocate on demand with fallback (SA3 resource tiers §5). |
| L-10 | Global scheduler budget | 4 threads, 2048 MB, lanes (encode 1, segment 3, …) | `src/main/scheduler.ts:55` [repo] | Default for basic machines. | Derived from hardware class (SA3 §3–4). |

## B. Image and size limits
| ID | Limit | Value | Where | Reason / status | How to raise |
|---|---|---|---|---|---|
| L-11 | Export resolution | `RES_MAX` 8192 on each side | `src/shared/outputLimits.ts:44` [repo] | Applied as a general cap; it should be per encoder and per format. | Per-encoder table in `outputLimits.ts` (SA2/SA3). Project canvas has no 8K ceiling. |
| L-12 | Hardware H.264 max side | 4096 | `src/shared/outputLimits.ts:74` [repo] | Correct for NVENC H.264 (4096×4096) [doc]. Software H.264 uses `RES_MAX`. | Per codec; HEVC and AV1 hardware go to 8192 on supported GPUs [doc]. |
| L-13 | Still pixel limit (import) | 0x3fff² ≈ 268 MP | `src/main/images.ts:161` sharp `limitInputPixels` [repo] | Blocks 32K stills (32 768 × 18 432 ≈ 604 MP). | Per job from preflight; streaming/tiled libvips reads (out-of-core plan). |
| L-14 | Still pixel limit (clip image) | 0x3fffffff ≈ 1.07 GP | `src/main/index/clipImage.ts:11` [repo] | Different value from L-13 for the same library; align when touched. | As L-13. |
| L-15 | Extract size | 16 to 16384 px | `src/shared/extract.ts:103, 537` [repo] | Validation range for extraction size. Review for capture and stills (stage 2). | Raise the range with a memory check. |
| L-16 | Byte arithmetic | w × h × bytes-per-pixel must use checked 64-bit-range integers | All size code [repo, rule] | Products exceed 2^31 above about 22K × 22K RGBA8. | Rule, not a number. Applies to all new code. |
| L-17 | FFmpeg per-frame size | about 268 MP (`av_image_check_size`) | FFmpeg in the bundled build [hyp] | Not verified in our build. 16K (15360 × 8640 ≈ 133 MP) fits; 32K frames must be tiled. | Test with the bundled binary (see L-21). |
| L-18 | GPU texture size | commonly 16384 per side (D3D11/WebGL2) [doc] | Renderer preview, future GPU backend [todo] | Varies per GPU; not measured. | Read per GPU at start; tile above the limit. |
| L-19 | Canvas area (Chromium) | not recorded [todo] | Renderer preview | Must be measured on the test matrix. | Proxy-sized preview always. |
| L-20 | WAV data size | 0xffffffff − 4096 bytes (4 GB RIFF) | `src/shared/audioRender.ts:23` [repo] | RIFF format limit. | Use RF64 or split files for longer renders (not planned yet). |
| L-21 | Bundled FFmpeg version | `ffmpeg-static` 5.3.0 (package) [repo] | `package.json`; the binary's `ffmpeg -version` line is **not recorded** [todo] | The addendum asks for the version recorded and a per-frame size test. Running the bundled binary was not permitted in this run. | Run `ffmpeg -version` from the packaged build, record it here, then add the size test. |
| L-22 | Local AI context | 8192 tokens | `src/main/ai/llamaServer.ts:12` `LLAMA_CONTEXT` [repo] | Model context setting for the local runtime. | Model and memory dependent. |

## C. Engine and protocol limits
| ID | Limit | Value | Where | Reason / status | How to raise |
|---|---|---|---|---|---|
| L-23 | Audio render pull frames | 4096 | `src/shared/audioProtocol.ts:19` `MAX_RENDER_PULL_FRAMES` [repo] | Protocol message bound to protect the audio service. | Protocol version bump. |
| L-24 | Audio protocol block size | 1–4096 | `src/shared/audioProtocol.ts:280` [repo] | Validation range. | Protocol version bump. |
| L-25 | AI runtime | ONNX Runtime WASM (CPU) only | `src/shared/models.ts`, `src/main/index/ortRuntime.ts` [repo] | No GPU execution provider yet. Core features never require a GPU. | Add GPU providers with CPU fallback (1.6.12). |
| L-26 | Preview sizes | proxy-sized | Preview design [repo] | Preview never decodes full 32K frames. | Stays. |
| L-27 | Memory per frame at 32K | RGBA8 ≈ 2.4 GB, RGBA16F ≈ 4.8 GB, RGBA32F ≈ 9.7 GB | Arithmetic [hyp, from `architecture-readiness.md`] | Frame cannot be assumed to fit in VRAM. | Out-of-core tiles (deferred; needs an approved decision). |

## E. Channel layouts and multichannel (DAW-C1, 1.6.6)
Model values come from `src/shared/music/channelLayout.ts`. Device, file and codec rows are **planned**: nothing here changes behaviour yet.

| ID | Limit | Value | Where | Reason / status | How to raise |
|---|---|---|---|---|---|
| L-28 | Channel count in the layout model | no maximum (discrete `count`: safe integer ≥ 1) | `channelLayout.ts` `discreteLayout`, `parseLayout` [repo] | Model rule (ADDENDUM-IMMERSIVE-AUDIO): limits come from devices, plugins, formats and CPU, not the model. Capacity is measured per device. | Not a model limit; add a row for each device, format or plugin ceiling. |
| L-29 | Sample-rate value in the model | integer 8000..192000 Hz | `channelLayout.ts` `MIN_SAMPLE_RATE_HZ`, `MAX_SAMPLE_RATE_HZ` [repo] | Value only. Device support is checked in the DAW-B2 paths. L-04 (three copies of the rate list) is unchanged. | Raise after the model is reviewed. |
| L-30 | Route gain | 0..4 (linear) | `channelLayout.ts` `MAX_ROUTE_GAIN` [repo] | Mirrors the audio graph gain bound (DAW-B3). | Same as the graph bound. |
| L-31 | WAV channel mask | 18 named speaker positions (WAVEFORMATEXTENSIBLE) | Not in code yet [doc, to verify] | Many height layouts need unassigned channels plus layout metadata (ADM BWF or sidecar). | Planned for multichannel export (1.6.9). |
| L-32 | Codec channel ceilings (Opus, AAC, MP3, FLAC) | see L-06; Opus with a mapping family can carry more [hyp] | `src/shared/audioQuality.ts` [repo] for L-06 | Per codec. The Opus figure is not verified. | Check the codec's own rules before raising any value. |
| L-33 | Device channel modes | WASAPI shared: Windows speaker setup; exclusive and ASIO: raw interface channels | DAW-B2 paths [planned, untested beyond WASAPI shared] | Shared mode follows the speaker setup, raw modes have no speaker meaning (ADDENDUM). | Device tests in DAW-B2 and the multichannel recording task. |
| L-34 | Plugin channel layouts (VST3) | plugin-specific | Not in code [todo] | Plugins vary in what they accept. | Negotiate per plugin in 1.6.8. |

## D. Process
- Adding a hard limit anywhere in code means adding a row here in the same commit.
- A row changes only with its reason and evidence. Estimates are marked [hyp]; measurements replace them when the hardware matrix runs (1.6.25).
- Open rows (marked [todo]): L-03, L-08, L-19, L-21 and the FFmpeg size test (L-17). They need a measurement or a file check before any change.

## Related
[Colour policy](2026-11-05-colour-policy.md) · [Resource tiers](2026-11-05-resource-tiers.md) · [Render plan](2026-11-05-render-plan.md) · [Architecture readiness](architecture-readiness.md)

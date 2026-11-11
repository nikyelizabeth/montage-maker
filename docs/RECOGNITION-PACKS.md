# Recognition Engine — model packs (research synthesis)

**Status:** research (2026-11-10). Feeds a later version plan; **not** an implementation green light.  
**Detail notes:** `planning/research/recognition/`  
**Reports:** `planning/reports/RESEARCH-recognition-packs-models-licensing.md`, `planning/reports/RESEARCH-media-ai-packs-audio-video-models.md`, `planning/reports/RESEARCH-stem-separation-commercial-alternatives.md`  
**Existing engine:** CLIP ViT-B/32 int8 via `onnxruntime-web` in the index worker (`src/shared/models.ts`, `src/main/index/*`); tags are plain strings today (no confidence / origin). Model key `id@revision#v{vocabulary}` is the pack hook. llama.cpp-style native pins already exist in `models.ts` (reuse for whisper.cpp if chosen).

Lane C verified hub cards, trees, and licence texts. **No weight downloads.** SHA-256 = HF LFS content digests at pins (or Git LFS pointers where noted). Lane B measures RAM/VRAM and ORT / native feasibility. This is **not legal advice**.

## Comparison table

| Model | Licence verdict | Download (primary) | ONNX | CPU feasible | GPU need | Job |
|---|---|---|---|---|---|---|
| **SigLIP** base-patch16-224 | **OK commercial** (Apache-2.0); on-demand | ~816 MB fp32 / **~211 MB** quant ONNX | Xenova split towers | Yes (quant) | Optional | Semantic search + zero-shot tags (**CLIP replacement**) |
| **Florence-2** base | **OK commercial** (MIT + custom .py MIT); on-demand | ~463 MB | Multi-session; gen loop host | Marginal | Preferred | Captions; OCR-lite; OD |
| **Grounding DINO** tiny | **OK commercial** (Apache-2.0); on-demand | ~690 MB / **~204 MB** quant ONNX | onnx-community; deformable-attn risk | Maybe | Preferred | Text-prompted boxes |
| **DINOv2** base | **OK commercial** (Apache-2.0 **at pin**; was CC-BY-NC); on-demand | ~346 MB / **~91 MB** quant | onnx-community | Yes | Optional | Vision similarity / near-dup |
| **PP-OCRv5** server rec (+ det + ori) | **OK commercial** (Apache-2.0); on-demand | **~179 MB** paddle stack; official ONNX ~85+88 MB | Official `*_onnx` repos | Yes | Optional | Dedicated OCR |
| **SAM2** hiera-small | **OK commercial** (Apache-2.0); on-demand | ~184 MB; quant ONNX ~70 MB class | onnx-community split; video memory hard | Image maybe | Preferred for video | Masks |
| **ViT** base-patch16-224 | Apache weights; **excluded** (redundant + ImageNet terms) | ~346 MB | onnx-community | Yes | Optional | Closed ImageNet labels |
| **Whisper** base | **OK commercial** (MIT/Apache-2.0); on-demand | **~77 MB** ONNX quant (or whisper.cpp ggml) | onnx-community; whisper.cpp alt | Yes | Optional | Speech-to-text captions / search |
| **Silero VAD** | **OK commercial** (MIT); on-demand | **~2.3 MB** ONNX | Official / deepghs | Yes | No | Speech regions; trim; duck |
| **HTDemucs** | **not OK** (research-only weights; code MIT) | ~84 MB | No (PyTorch) | Maybe | Preferred | Stem separation — **excluded** |
| **Open-Unmix umxhq** | **OK commercial** (Zenodo MIT); MUSDB-train legal-packet note; on-demand | ~143 MB (4×.pth) | Convert (community ORT exists) | Yes | Optional | 4-stem candidate (prefer over umx/umxl) |
| **Open-Unmix umxl** | **not OK** (CC BY-NC-SA 4.0) | ~452 MB | — | — | — | Default upstream model — **excluded** |
| **Spleeter** 2/4/5 stems | **OK commercial** (JOSS MIT models); README “code only” residual → legal packet; on-demand | ~70–183 MB tarball | Convert | Yes | Optional | 2-stem karaoke + 4/5 stems |
| **Kim Mel-Band RoFormer** | **OK commercial** (HF MIT @ `ac9b061…`); on-demand | ~871 MB ckpt | Hard | Slow | Preferred | Vocals / instrumental only |
| **Demucs v2/v3/MDX bags** | **not OK** (same research-only author statement as HTDemucs) | varies | — | — | — | **excluded** |
| **viperx BS-RoFormer** | **not OK** (no weights licence) | ~large | — | — | — | **excluded** |
| **DSP centre + HPSS** | **OK commercial** (no weights) | 0 | N/A | Yes | No | Free baseline — ships without model |
| **Basic Pitch** | **OK commercial** (Apache-2.0); on-demand | **~0.2 MB** ONNX | Official in-repo | Yes | No | Audio → MIDI |
| **Beat This!** | **OK commercial** (MIT); on-demand; no madmom DBN | ~8–78 MB ckpt | Convert in Lane B | small: yes | final: preferred | Beat / downbeat |
| **CLAP** LAION htsat-unfused | **OK commercial** (Apache-2.0); on-demand | ~615 MB fp / **~161 MB** quant ONNX | Xenova towers | Yes (quant) | Optional | Text↔audio sound-library search |
| **MS-CLAP** | MS-PL — **avoid as default** | ~690 MB (2023) | No first-party | Maybe | Preferred | Same job; prefer LAION |
| **TransNetV2** | **OK commercial** (MIT); on-demand | **~31 MB** ONNX | edgetools / elya5 | Yes | Optional | Shot / scene cuts |
| **BiRefNet** | **OK commercial** (MIT); on-demand | ~444 MB | Convert in Lane B | Marginal | Preferred | Background removal / matting |
| **Depth Anything V2 Small** | **OK commercial** (Apache-2.0); on-demand | ~99 MB / **~27 MB** quant | onnx-community | Yes (quant) | Optional | Monocular depth (**Small only**) |
| **RIFE** v4.9 | **OK commercial** (MIT); on-demand | **~21 MB** ONNX | edgetools | Slow | Preferred | Frame interpolation / slow-mo |
| **Real-ESRGAN** x4 | **OK commercial** (BSD-3); legal-packet note; on-demand | **~67 MB** | ncnn / convert | Slow | Preferred | Upscaling |
| **YuNet** | **OK commercial** (MIT); on-demand | **~227 KB** | OpenCV Zoo | Yes | No | Face **detection** only (reframe) |
| *Current CLIP* (shipped path) | MIT (Xenova card path) | ~154 MB quant | Yes (in product) | Yes | No | Search + tags (baseline) |

## Pack list (owner 2026-11-10)

| Pack | Models | Notes |
|---|---|---|
| **Phase 1 core** | SigLIP + PP-OCRv5 + taxonomy packs + **Whisper base** + **Silero VAD** | Vision + speech foundation |
| **Music pack** | Basic Pitch + Beat This! + CLAP (LAION) + **DSP stem baseline**; ML stems **none yet** as default | After eval: prefer **Open-Unmix umxhq** on-demand; Kim Mel-Band for vocals-only; **no** HTDemucs/umxl/Demucs bags/viperx |
| **Video editing pack** | TransNetV2 + BiRefNet + Depth Anything V2 **Small** + RIFE + Real-ESRGAN + YuNet (detect only) | Heavy models stay on-demand |
| **Objects & Masks** (later phase) | Grounding DINO + SAM 2 | After core tags/OCR; see prior research |
| **Excluded** | Google ViT, RMBG, pyannote (gated), face-identity, Depth V2 Base/Large, HTDemucs / Demucs bags, umxl, viperx BS-RoFormer | See `excluded-audio-video.md` + `stems-*.md` |

## Recommended minimal set

Avoid duplicates; prefer models that fit the current worker architecture.

1. **SigLIP (quant ONNX)** — primary embed + zero-shot for packs. **Replaces CLIP** for new indexes (full re-embed on cutover). Keep CLIP until SigLIP parity is measured (Lane B).
2. **PP-OCRv5 server stack** (det + rec + doc ori) — poster/stage/signage text for Music and event libraries; named-artist-safe path.
3. **Whisper base (ONNX quant or whisper.cpp)** + **Silero VAD** — captions and speech search; VAD gates Whisper and ducking.
4. **Label/taxonomy packs only** (no weights) for Music, Automotive, Wildlife, Fashion, Sports — prompts + metadata rules over SigLIP.

**Defer**

| Model | Why |
|---|---|
| Florence-2 | Captions valuable later; ORT generation + `trust_remote_code` complexity; OCR covered by PP-OCR; speech covered by Whisper |
| DINOv2 | Overlaps SigLIP image similarity unless measured near-dup win |
| ViT ImageNet | Redundant; ImageNet comfort risk; owner exclude |
| Grounding DINO + SAM2 | Objects & Masks pack after core |
| Music / Video editing pack models | Optional packs after Phase 1 measures (except licence-blocked HTDemucs) |

**SigLIP vs CLIP:** Prefer SigLIP as the long-term default; do not run both for the same library index.  
**DINOv2 vs SigLIP:** Skip DINOv2 initially.  
**Florence vs PP-OCR:** PP-OCR for text; Florence only if image captions become a product requirement.  
**Whisper size:** base multilingual default; distil-large-v3 / small.en optional after measure.  
**ViT / RMBG / pyannote / face-id / HTDemucs weights:** Do not ship.

## Audio & video packs

Shared Recognition Engine rules still apply: pinned + hashed files, approved-models list, **local only**, never bundled in public builds until approved.

### Whole-library indexing vs on-demand

| When user enables… | May run during whole-library / incremental index | On-demand only (per clip / export / tool) |
|---|---|---|
| Phase 1 core (vision) | SigLIP embed + optional PP-OCR on stills/keyframes | — |
| Phase 1 core (speech) | Silero VAD scan; Whisper on **speechy** segments only | Interactive re-transcribe |
| Music pack | CLAP embed for **sound-library** audio | Basic Pitch MIDI; Beat This! grid; DSP stem baseline; (no Demucs; ML stems after eval) |
| Video editing pack | TransNetV2 shot list; optional YuNet face boxes for reframe helpers | BiRefNet; Depth Small; RIFE; Real-ESRGAN |
| Objects & Masks | — (deferred) | Grounding DINO + SAM2 when that pack ships |

Protected / locked media: **never indexed** (existing security rule).

### Music pack detail

- **CLAP (LAION + Xenova quant)** — text query over SFX/music beds (parallel to SigLIP for images). Prefer over Microsoft MS-CLAP (MS-PL).
- **Basic Pitch** — instrument-agnostic audio→MIDI for Music Studio.
- **Beat This!** — beat/downbeat without madmom DBN (keeps MIT path). Prefer `small0` if quality allows.
- **Stem separation (2026-11-10 research)** — **DSP centre-channel + HPSS baseline** may ship with no model. **No ML stem model in the Music pack default yet.** First on-demand ML candidate after Lane B eval + legal packet: **Open-Unmix umxhq** (Zenodo MIT, 4-stem). Vocals-only alt: **Kim Mel-Band RoFormer** (HF MIT). Spleeter (JOSS MIT) secondary pending README residual. **Excluded:** HTDemucs, Demucs v2/v3/MDX bags, umxl (NC), viperx BS-RoFormer (unlicensed). Dossiers: `planning/research/recognition/models/stems-*.md`.

### Video editing pack detail

- **TransNetV2** — auto scene cuts / chapters.
- **BiRefNet** — matting (replacement for excluded RMBG).
- **Depth Anything V2 Small only** — Base/Large are CC-BY-NC.
- **RIFE** — slow motion / frame insert in export.
- **Real-ESRGAN** — upscale; BSD-3 + legal-packet note on training-data Qs.
- **YuNet** — face **boxes** for auto-reframe only; never identity.

## Pack architecture

### Manifest (installable unit)

```text
pack.id            # e.g. mirage.pack.music
pack.version       # semver
pack.kind          # "taxonomy" | "model" | "mixed"
models[]           # { id, hub, revision, files[{name,size,sha256}], licence, licenceUrl, role }
taxonomy           # labels / hierarchies / aliases
prompts            # zero-shot templates (SigLIP hypothesis strings)
metadataRules      # map model outputs → library fields (non-destructive)
referenceData      # optional licensed catalogs (hashes); never a celebrity face DB
runtime            # "ort-web" | "ort-node" | "paddle-onnx" — must be on approved list
requires           # other pack ids or runtime ids
```

### Runtime sharing

- One **Recognition Engine** process/worker family; packs do not ship arbitrary code.
- Packs that share a model id+revision share **one loaded session**; taxonomy-only packs add **no** weights.
- Custom packs: user labels/prompts/rules over an **installed** approved model — **no** arbitrary code, no unsigned weights.
- Install/remove: same hash-checked download path as `MODELS` / model manager; signature = size + sha256; refuse mismatched bytes.
- Per-profile enablement; locked/protected content **never indexed** (existing security rule).

### Hook into today’s key

Extend `modelKey` conceptually to:

`{modelId}@{revision}#v{vocabularyOrTaxonomy}#pack:{packId}@{packVersion}`

so smart collections and vectors invalidate when pack taxonomy or model pin changes.

## Data model changes (needed)

| Field | Purpose |
|---|---|
| `tag.origin` | `user` \| `ai` \| `pack` |
| `tag.confidence` | 0–1; UI: **confirmed** vs **AI suggestion** |
| `tag.model` / `tag.pack` | Pin ids for audit + re-index |
| Corrections store | User accept/reject/rename; local only |
| Improvement path | Per-user prototypes / few-shot exemplars in profile storage — **no cloud**; optional pack “personalize” that never uploads |

Organisation stays **non-destructive** (tags + smart collections; no forced album moves). Indexing stays **incremental** (existing “needs embedding” gates + pack/model version triggers).

## Distribution policy

1. **Never** bundle recognition weights in public builds until an owner-approved models list says so.
2. Large downloads = **in-app jobs**, only when the user enables the feature / installs a pack (existing large-model rule).
3. Maintain an **approved-models list** file (path TBD by implementers; e.g. under `src/shared/` or `docs/` + packaging check) that `dist`/package asserts: unapproved model files cannot enter a public build.
4. Pins: hub revision + per-file sha256 (HF LFS oid or measured digest); same trust model as CLIP/ORT today.
5. Attribution: licences screen lists every installed pack’s licence URL + copyright line.

## Named-artist recognition

Per owner guidance:

- Prefer **metadata**, **OCR** (posters, stage signage), **event info**, and **licensed reference catalogs**.
- **Do not** ship a built-in celebrity face database.
- Any face matching: **opt-in**, **local**, only against people the **user** labelled; never cloud identity APIs.
- Music pack: OCR + SigLIP scene/instrument tags + catalog metadata — not appearance matching.

## Open questions (owner / legal packet)

1. Accept ImageNet-trained ViT risk or permanently exclude (research recommends exclude; owner already excludes from packs).
2. SigLIP cutover: hard replace CLIP vs dual-run migration window.
3. OCR / Whisper runtime: allow `onnxruntime-node` / DirectML / whisper.cpp native if WASM fails (architecture touch → gate if new process).
4. Florence captions: product need vs defer (speech captions covered by Whisper).
5. Attribution copy for Google / Microsoft / Meta / IDEA-Research / PaddlePaddle / OpenAI / Silero / Spotify / JKU / LAION / OpenCV Zoo / hzwer / xinntao on the licences screen.
6. Whether taxonomy packs may ship small **licensed** reference embeddings (catalog) under their own terms.
7. Approved-models list ownership (release engineering vs docs).
8. Real-ESRGAN training-data / unanswered author threads (#1015/#1016) — keep on-demand + legal packet.
9. Beat This! training-corpus provenance vs MIT weights (upstream assessment note).
10. Stem ML legal packet: MUSDB provenance on umx/umxhq; Spleeter README vs JOSS MIT wording; UVR-team informal credit grant — before any on-demand stem weights ship.

## Codex decision (safest)

Phase 1 without waiting: **SigLIP + PP-OCR + Whisper base + Silero VAD + taxonomy packs**. Music/Video packs are optional on-demand after Lane B eval for every verdict that is not **not OK**. Never ship ViT, RMBG, pyannote, face-identity, Depth V2 Base/Large, HTDemucs, Demucs bags, umxl, or unlicensed UVR/RoFormer mirrors. Music stems: **DSP baseline now**; ML **none yet** until umxhq/Kim(/Spleeter) eval. Prefer LAION CLAP over MS-CLAP. No face celebrity DB; no public bundling; no purchases or gated sign-ins.

### Owner decision 2026-11-10 23:06

Scope = **all** vision candidates except Google ViT (excluded: redundant with SigLIP + ImageNet data-terms risk; do not download it). Evaluate: SigLIP, PP-OCRv5 (det+rec+ori), Florence-2 base, DINOv2 base, Grounding DINO tiny, SAM 2 small. Rollout the plan must support:

1. **Phase 1:** SigLIP + PP-OCRv5 + label-only packs (Music, Automotive, Wildlife, Fashion, Sports)  
2. **Phase 2:** Florence-2 descriptions + DINOv2 find-similar/grouping  
3. **Phase 3:** Objects & Masks (Grounding DINO + SAM 2), also feeding the video editor (cut-outs, background removal, tracking)

Every model is an **optional on-demand download** (pinned, hashed, approved-models list, local only), one shared engine. Also measure sequential vs concurrent memory with all six installed, and per-photo indexing cost of each phase on CPU and GPU; recommend which models run on whole-library indexing vs on demand only.

### Measured numbers (Lane B eval, 2026-11-11)

Host: RTX 4080 16 GB, `onnxruntime-node`/`web` **1.22.0** throwaway env. Detail: `planning/research/recognition/eval/RESULTS.md`.

| Model (quant unless noted) | Disk | CPU b1 (ms) | DML b1 (ms) | ort-web load | Whole-library? |
|---|---:|---:|---:|---|---|
| SigLIP vision | ~95 MB | ~59 | **crash** | OK | **Yes** (CPU/WASM) |
| SigLIP text | ~106 MB | ~18 | **crash** | — | queries / tags |
| PP-OCR det fp32 ONNX | ~84 MB | ~750 @640² | ~23 | OK | Optional keyframes; prefer DML |
| PP-OCR rec fp32 ONNX | ~81 MB | ~345 | ~6 | OK | Per crop |
| Florence-2 vision | ~89 MB | ~166 | ~33 | OK | **On demand** (full gen TBD) |
| DINOv2 | ~87 MB | ~141 | ~86 | OK | On demand / similar |
| Grounding DINO | ~194 MB | needs tokens | ~107 | OK | **On demand** |
| SAM2 vision | ~57 MB + data | ~1760 | ~200 | **FAIL** | **On demand** (ort-node) |

Shared SigLIP session across two packs: **1 load**. Taxonomy pack: **0** extra weights. All six sessions retained ≈ **1.5 GB** RSS (CPU). Doc-ori still paddle-only at pin.

**Adopt first:** SigLIP quant + PP-OCR ONNX (DML for OCR; CPU/WASM for SigLIP until DML crash fixed). Phase 2/3 on demand as above.

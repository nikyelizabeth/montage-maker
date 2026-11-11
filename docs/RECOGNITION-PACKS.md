# Recognition Engine — model packs (research synthesis)

**Status:** research (2026-11-10). Feeds a later version plan; **not** an implementation green light.  
**Detail notes:** `planning/research/recognition/`  
**Report:** `planning/reports/RESEARCH-recognition-packs-models-licensing.md`  
**Existing engine:** CLIP ViT-B/32 int8 via `onnxruntime-web` in the index worker (`src/shared/models.ts`, `src/main/index/*`); tags are plain strings today (no confidence / origin). Model key `id@revision#v{vocabulary}` is the pack hook.

Lane C verified hub cards, trees, and licence texts. **No weight downloads.** SHA-256 = HF LFS content digests at pins. Lane B measures RAM/VRAM and ORT feasibility. This is **not legal advice**.

## Comparison table

| Model | Licence verdict | Download (primary) | ONNX | CPU feasible | GPU need | Job |
|---|---|---|---|---|---|---|
| **SigLIP** base-patch16-224 | **OK commercial** (Apache-2.0); on-demand | ~816 MB fp32 / **~211 MB** quant ONNX | Xenova split towers | Yes (quant) | Optional | Semantic search + zero-shot tags (**CLIP replacement**) |
| **Florence-2** base | **OK commercial** (MIT + custom .py MIT); on-demand | ~463 MB | Multi-session; gen loop host | Marginal | Preferred | Captions; OCR-lite; OD |
| **Grounding DINO** tiny | **OK commercial** (Apache-2.0); on-demand | ~690 MB / **~204 MB** quant ONNX | onnx-community; deformable-attn risk | Maybe | Preferred | Text-prompted boxes |
| **DINOv2** base | **OK commercial** (Apache-2.0 **at pin**; was CC-BY-NC); on-demand | ~346 MB / **~91 MB** quant | onnx-community | Yes | Optional | Vision similarity / near-dup |
| **PP-OCRv5** server rec (+ det + ori) | **OK commercial** (Apache-2.0); on-demand | **~179 MB** paddle stack; official ONNX ~85+88 MB | Official `*_onnx` repos | Yes | Optional | Dedicated OCR |
| **SAM2** hiera-small | **OK commercial** (Apache-2.0); on-demand | ~184 MB; quant ONNX ~70 MB class | onnx-community split; video memory hard | Image maybe | Preferred for video | Masks |
| **ViT** base-patch16-224 | Apache weights; **ImageNet data terms → legal packet** | ~346 MB | onnx-community | Yes | Optional | Closed ImageNet labels (**redundant**) |
| *Current CLIP* (shipped path) | MIT (Xenova card path) | ~154 MB quant | Yes (in product) | Yes | No | Search + tags (baseline) |

## Recommended minimal set

Avoid duplicates; prefer models that fit the current worker architecture.

1. **SigLIP (quant ONNX)** — primary embed + zero-shot for packs. **Replaces CLIP** for new indexes (full re-embed on cutover). Keep CLIP until SigLIP parity is measured (Lane B).
2. **PP-OCRv5 server stack** (det + rec + doc ori) — poster/stage/signage text for Music and event libraries; named-artist-safe path.
3. **Label/taxonomy packs only** (no weights) for Music, Automotive, Wildlife, Fashion, Sports — prompts + metadata rules over SigLIP.

**Defer**

| Model | Why |
|---|---|
| Florence-2 | Captions valuable later; ORT generation + `trust_remote_code` complexity; OCR covered by PP-OCR |
| DINOv2 | Overlaps SigLIP image similarity unless measured near-dup win |
| ViT ImageNet | Redundant; ImageNet comfort risk |
| Grounding DINO + SAM2 | Localisation/masks packs after core tags/OCR ship |

**SigLIP vs CLIP:** Prefer SigLIP as the long-term default; do not run both for the same library index.  
**DINOv2 vs SigLIP:** Skip DINOv2 initially.  
**Florence vs PP-OCR:** PP-OCR for text; Florence only if captions become a product requirement.  
**ViT:** Do not ship.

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

1. Accept ImageNet-trained ViT risk or permanently exclude (research recommends exclude).
2. SigLIP cutover: hard replace CLIP vs dual-run migration window.
3. OCR runtime: allow `onnxruntime-node` / DirectML for PP-OCR if WASM fails (architecture touch → gate if new process).
4. Florence captions: product need vs defer.
5. Attribution copy for Google / Microsoft / Meta / IDEA-Research / PaddlePaddle on the licences screen.
6. Whether taxonomy packs may ship small **licensed** reference embeddings (catalog) under their own terms.
7. Approved-models list ownership (release engineering vs docs).

## Codex decision (safest)

Minimal product direction without waiting: **SigLIP + PP-OCR + taxonomy packs**; everything else deferred; no face celebrity DB; no public bundling; legal packet gets the table above. No purchases or sign-ups required for these hubs.

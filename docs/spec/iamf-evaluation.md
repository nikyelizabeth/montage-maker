# IAMF evaluation (IMM-contract research)

Status: **research only for 1.8.8 activation.** No product encode/export in this cut. Recommendation at the bottom: **defer** (with optional contracts-only adapter later). Not a legal conclusion.

Related: [adm-bwf.md](adm-bwf.md) · [immersive-objects.md](immersive-objects.md) · `planning/replan/proposed-tasks/1.8.8-next/90-DEFERRED.md` · PATENT-CHECKLIST (immersive audio notes)

## What IAMF is
**Immersive Audio Model and Formats (IAMF)** — Alliance for Open Media codec-agnostic immersive-audio model plus IA Sequence / ISO-BMFF container. Supports channel-, scene-, and object-based elements; this version documents Opus, AAC-LC, FLAC, and LPCM codecs. Spec points rendering detail to a separate Open Audio Renderer (OAR) document.

## Dated sources (fetched 2026-11-22)

| Source | URL | Date / version noted | What was verified |
|---|---|---|---|
| IAMF specification | https://aomediacodec.github.io/iamf/ | **v2.0.0 Final Deliverable, 24 August 2026** | Model + formats; codecs listed; AS-IS disclaimer |
| AOM overview | https://aomedia.org/specifications/iamf/ | fetched 2026-11-22 | Points at open reference decoder + test streams |
| libiamf (reference decoder) | https://github.com/AOMediaCodec/libiamf | fetched 2026-11-22; README cites IAMF v2.0.0 / 24 Aug 2026 | Decoder-focused reference; conformance tests |
| libiamf licence (publisher claim) | GitHub repo metadata / README ecosystem | fetched 2026-11-22 | Reported as **BSD 3-Clause Clear** — re-read `LICENSE` file before any vendor |
| iamf-tools licence text | https://github.com/AOMediaCodec/iamf-tools/blob/main/LICENSE | fetched 2026-11-22 | BSD-style redistrib + **Alliance for Open Media Patent License 1.0** (royalty-free, non-sublicensable, defensive conditions; reproduce licence with Implementation) |
| FFmpeg / external encode notes | https://github.com/AOMediaCodec/iamf-tools/blob/main/docs/external/encoding_with_external_tools.md | fetched 2026-11-22 | Documents FFmpeg `stream_group` IAMF mux examples; MP4Box path |

## Capability matrix

| Concern | Finding | Evidence tag |
|---|---|---|
| Open specification | Yes — AOM final deliverable v2.0.0 | [doc] 2026-08-24 |
| Reference decoder | libiamf (decoder + conformance) | [doc] GitHub 2026-11-22 |
| Reference / helper encode | iamf-tools + FFmpeg examples (external) | [doc] |
| Mirage FFmpeg product build | Self-built montage-mirage FFmpeg; **no IAMF product path audited in-tree this session** | [untested] vs our `scripts/ffmpeg` |
| Object/bed model fit | Aligns conceptually with IMM-objects; still needs mapping work after objects+ADM | [gap] |
| Licence (code) | BSD-family claims for libiamf / tools — **usable-looking but must pin exact LICENSE text + notices before ship** | [doc] needs pin |
| Patents | AOM Patent License 1.0 grants royalty-free Necessary Claims with **conditions** (availability of Licensee's claims, licence reproduction). Not FTO advice | [doc] needs owner/legal before public |
| GPL risk | Spec/reference stack described as BSD/AOM — **do not pull GPL ADM/IAMF libs**; verify any FFmpeg configure path | policy |
| UI / trademarks | No “Atmos” / Dolby marks; IAMF is AOM — still avoid implying certification | policy |

## Options for Mirage

| Option | Meaning | Fit for 1.8.8 first slice |
|---|---|---|
| **implement-now** | Ship product encode and/or decode in 1.8.8 | **No** — objects+open ADM are the delivery path; FFmpeg/build + patent-condition review unfinished; size large |
| **contracts-only** | Thin delivery-adapter interface beside ADM (types + “not available” UI honesty) without muxer | Optional later; **not required** to close this cut |
| **defer** | 90-DEFERRED / 1.8.8b + DEFERRED-FEATURES row | **Chosen** |

## Recommendation (Codex / Cursor decision)
**defer** IAMF product encode/export to **1.8.8b**.

Reasons (safest in-scope):
1. First slice already delivers open interchange via **ADM BWF** ([adm-bwf.md](adm-bwf.md)).
2. libiamf is decoder-oriented; product encode needs FFmpeg/iamf-tools integration plus CODEC-LICENSING / notices work — owner-gated for default/build changes.
3. AOM patent licence conditions need owner/legal review before any public claim of IAMF support.
4. Manager decision: do not expand mid-flight if licences look clearer later.

**contracts-only** may be queued in 1.8.8b as a one-task adapter stub after ADM lands; do not treat as implement-now.

## Downstream
- Product: **90-DEFERRED** + `planning/roadmap/DEFERRED-FEATURES.md` IAMF row (this activation).
- No change to `exposed-commands.json`; no SDK tree committed.

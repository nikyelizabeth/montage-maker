# Cinema delivery: JPEG 2000 masters, DCP and IMF (plan)

Task: FEATURE-jpeg2000-and-cinema-delivery (Part B, plan only). Agent: claude-opus. 2026-11-11.
Owner ask (2026-11-09 15:00): "add JPEG 2000 if we can". Part A (built): `src/shared/jpeg2000.ts`, import of .jp2/.j2k/.j2c and .mxf.
No purchases, no installs, no web access this session: every external licence/spec fact below is marked **verified** (read in this repo or measured here) or **to verify** (engineering knowledge; re-read the primary source before the build task relies on it). Nothing here is a legal conclusion; legal questions are in docs/legal/LEGAL-REVIEW-PACKET.md §6.4 (items 36–41).

## 1. What exists now (verified, measured on this PC)

| Item | State |
|---|---|
| Encoder | FFmpeg 6.1.1-montage-mirage native `jpeg2000` (LGPL code in our GPL build). 5/3 reversible + 9/7 integer wavelet; `-format j2k|jp2`; tiles; progression order; `-layer_rates`; 8–16-bit RGB/YUV/gray, alpha. No `xyz12` input pixel format, no codeblock/precinct/Rsiz (profile) options. |
| Decoder | FFmpeg native `jpeg2000` (frame + slice threads, `-lowres`). Decodes X′Y′Z′ codestreams to `xyz12le`. |
| OpenJPEG | **Not in our build** (FFMPEG-COMPLIANCE.md minimal plan). Present only in the unused gyan `ffmpeg-static` (benchmark only). |
| Lossless | 5/3 decode bit-exact at 8/10/12/16-bit, `.jp2` and `.j2c`, sequence and MXF; all 4096 12-bit codes survive (test/jpeg2000.test.ts). |
| X′Y′Z′ | Float filter chain (`lut1d` gamma 2.4 decode → `colorchannelmixer` Rec.709→XYZ × 48/52.37 → `lut1d` 1/2.6 → `gbrp12le`): within 1 code value of the SMPTE 428-1 formula for white, black, grey, red, dark colours. D65 white → (3883, 3960, 4092). |
| MXF | FFmpeg generic `mxf` muxer wraps JPEG 2000 frames (OP1a). **Not** an AS-DCP/SMPTE ST 429-4 track file and not IMF ST 2067-5. |
| Rate cap | Native `-layer_rates` is **not a hard cap**: `layer_rates 8` on a noisy 1080p 12-bit frame gave 3.4 MB (DCI 24 fps limit is 1,302,083 bytes/frame). A DCI rate cap needs OpenJPEG's rate control or an encode-measure-retry loop. |

Benchmark (1080p, 24 frames, noisy testsrc2, this PC, same session as other lanes: indicative only):

| Encoder / setting | Time (24 f) | Size / frame | Quality |
|---|---|---|---|
| native 5/3 lossless, 8-bit RGB | 4.3–5.2 s | 4083 KiB | bit-exact |
| OpenJPEG lossless (ffmpeg-static) | 1.9–2.2 s | 3906 KiB | bit-exact (same decode) |
| native 9/7 `-q:v 1`, 12-bit, 1 frame | 1.78 s | 5054 KiB (71% of lossless) | 65.9 dB PSNR vs 5/3 |
| native 9/7 `-q:v 3` (= "visually lossless") | 1.76 s | 4605 KiB (65%) | 63.2 dB |
| native 9/7 `-q:v 5` | 1.71 s | 4277 KiB (60%) | 61.0 dB |
| OpenJPEG 9/7 `compression_level 10` | 2.2 s / 24 f | 304 KiB | not comparable (different rate meaning) |

Decision (Codex decision, recorded in the report): masters use the **native** encoder (already in the build, bit-exact, all depths). OpenJPEG is ~2.2x faster and has cinema profiles + rate control, so it is the recommended backend **for DCP** (section 4), added to the private FFmpeg build in that task (BSD-2-Clause; notice in DEPENDENCIES.md).

## 2. DCI / SMPTE DCP requirements (to verify against DCI DCSS 1.4.x and SMPTE ST 429 before building)

| Area | Requirement (engineering summary) |
|---|---|
| Picture container | 2K 2048×1080 (Flat 1998×1080, Scope 2048×858); 4K 4096×2160 (Flat 3996×2160, Scope 4096×1716). Picture is letterboxed/pillarboxed inside the container aspect, never stretched. |
| Frame rate | DCI: 24 and 48 fps (2K 48 for HFR/3D). SMPTE DCP also allows 25/30/50/60 (and HFR) — player support varies; offer 24 by default, 25 for PAL regions. |
| Colour | X′Y′Z′, 12 bits per component, gamma 2.6, 48 cd/m² reference white, code value ceiling 52.37 cd/m² (SMPTE 428-1). Source assumed Rec.709/BT.1886 today; P3/ACES inputs come from the 1.6.14 OCIO pipeline. |
| Codestream | JPEG 2000 Part 1, **irreversible 9/7 only**, DCI profile (Rsiz cinema 2K/4K): one tile = whole image, code-blocks 32×32, precincts 256×256 (128×128 at the lowest level), ≤5 decomposition levels for 2K / ≤6 for 4K (and 2K-extractable 4K: CPRL progression), one quality layer, max component size limits. |
| Bit rate | ≤250 Mb/s total picture (1,302,083 bytes/frame at 24 fps; 4K-in-2K component limits apply). |
| Wrapping | Picture and sound each in their own MXF track file (frame-wrapped, OP-Atom style, SMPTE ST 429-4 for SMPTE DCP, Interop variant for legacy). |
| Sound | Linear PCM 24-bit, 48 kHz or 96 kHz, up to 16 channels (5.1 = channels 1–6 L R C LFE Ls Rs), WAV essence in MXF (ST 429-3). |
| Packaging | CPL (composition: reels, edit rate, entry point/duration, content title, kind), PKL (hashes SHA-1 base64 + sizes of every asset), ASSETMAP, VOLINDEX. SMPTE CPL/PKL may be XML-signed (XMLDSig with an X.509 chain); signing is required for encrypted content. |
| Subtitles | SMPTE timed text (ST 428-7) with fonts in MXF, or Interop XML. Out of scope for the first DCP task. |
| Encryption (optional) | AES-128 CBC per track file, KDM (ST 430-1) to a target projector certificate, signer chain (ST 430-2). |

## 3. IMF (to verify against SMPTE ST 2067-2/-3/-5/-21/-40)

- IMF App 2/2E (studio masters): JPEG 2000 (App 2E allows higher bit depth / HDR, and HTJ2K in later editions) in MXF (ST 2067-5), PCM audio, CPL + OPL, ASSETMAP, PKL.
- Netflix/Amazon accept IMF App 2E; delivery specs add their own checks.
- IMF is a mastering format for streaming platforms, not a cinema format; it shares most packaging work (CPL/PKL/ASSETMAP, MXF track files) with DCP, so it follows the DCP tasks.

## 4. Open libraries and tools (licences: **to verify** unless stated)

| Component | Use | Licence | Ship? |
|---|---|---|---|
| FFmpeg native jpeg2000 | masters, import | LGPL-2.1+ (in our GPL build) — **verified** in build | yes (private) |
| OpenJPEG 2.5.x (`libopenjpeg`) | DCI profile codestreams, rate control, faster encode | BSD-2-Clause (task text; re-read LICENSE) | yes, in the private FFmpeg build after review |
| asdcplib (CineCert) | AS-DCP / IMF MXF track files (picture, sound, timed text), encryption | BSD-3-Clause (to verify) | candidate: separate small helper executable (`mm-asdcp`), BSD notice |
| libdcp / DCP-o-matic | reference implementation of the whole DCP | GPL-2.0+ (task text) | **never** (study behaviour only, no code copied) |
| ClairMeta (Ymagis/Eclair) | DCP/IMF validator (Python) | BSD-3-Clause (to verify) | no: QA tool run in tests/harness on this PC only, never installed for users |
| Netflix Photon | IMF validator (Java) | Apache-2.0 (to verify) | no: QA tool only |
| DCP-o-matic "verify" / EasyDCP Player / NeoDCP | third-party verification | GPL / commercial | no; EasyDCP/NeoDCP would be a purchase (not allowed without owner) |
| SMPTE ST 428/429/430, ST 2067 documents | specs | copyrighted standards, sold by SMPTE | reading = owner purchase decision (packet item 39); DCI DCSS is free to read |

Separate licence needed? Engineering view: none for unencrypted DCP/IMF with BSD/Apache tools; open questions for counsel are JPEG 2000 patents (item 38), use of the words DCP/DCI/IMF (item 41) and KDM crypto/certificates (item 40). No purchase is required to build and validate an unencrypted DCP.

## 5. Recommended release slot

**1.6.14 — Shared colour model** (RELEASE-MAP; PW-2 OpenColorIO + ACES). Reasons: DCP picture is an output colour transform (Rec.709/P3/ACES → X′Y′Z′) that belongs in the shared OCIO pipeline, not in a second hand-made filter; ACES ODTs include DCDM X′Y′Z′; the release already carries LUT export and pro colour QA. The interim float LUT chain in `jpeg2000.ts` is kept as the reference the OCIO path must match (≤1 code value).
Master export (JPEG 2000 sequence / MXF in the Advanced export view) stays in **1.6.11** as follow-up 3514mb.

## 6. Task list (proposed; the manager places them)

| Id | Release | Size | Depends | Goal / done when |
|---|---|---|---|---|
| 3514mb FEATURE-jpeg2000-master-export (queued) | 1.6.11 | medium | 3514m | Advanced export view offers "JPEG 2000 master" (sequence / MXF; lossless/visually lossless; 8–16-bit; RGB / cinema X′Y′Z′) through the registry; help page + harness shots + import check; defaults unchanged. |
| P-DCP-1 OpenJPEG cinema codestreams | 1.6.14 | medium | OCIO pipeline task of 1.6.14, 3514mb | libopenjpeg added to the private FFmpeg build (licence + source archive updated); DCI 2K/4K profile codestreams under 1,302,083 bytes/frame at 24 fps on a noisy test; X′Y′Z′ from the OCIO output transform matches `dciCodeValues` within 1. |
| P-DCP-2 AS-DCP track files | 1.6.14 | large | P-DCP-1, asdcplib licence verified (owner OK on helper executable) | picture + 24-bit PCM sound MXF track files (SMPTE); ClairMeta (QA-only) reports no errors on a 10 s 2K flat test; no encryption. |
| P-DCP-3 CPL/PKL/ASSETMAP + "Cinema package" export | 1.6.14 | large | P-DCP-2 | SMPTE DCP folder (unsigned, unencrypted), reels, 2K/4K flat/scope, 24/25/48 fps; ClairMeta clean; plays in DCP-o-matic player if the owner already has it (install nothing); help page; UI wording per packet item 41 ("Cinema package (DCP)", no "DCI-compliant" claim). |
| P-DCP-4 KDM encryption | later | large | P-DCP-3, **owner: new encryption policy** + counsel item 40 | gate only: decision brief, nothing built. |
| P-IMF-1 IMF App 2E | after P-DCP-3 | large | P-DCP-3, Photon licence verified | IMF package (ST 2067-5 MXF, CPL/OPL) validated by Photon (QA-only). |

Written to `planning/replan/proposed-tasks/PROPOSED-cinema-delivery-dcp-imf.md`.

## 7. Risks

- Native encoder speed (~5 fps at 1080p 8-bit) makes long masters slow; OpenJPEG or threading across frames (FFmpeg frame threads are used) is the lever. Measure in 3514mb on a 3-minute timeline.
- X′Y′Z′ correctness depends on the source being Rec.709/BT.1886; wrong for P3/HDR sources until OCIO (1.6.14). 3514mb labels the option "Cinema colour (from Rec.709)".
- Player compatibility of generic OP1a MXF JPEG 2000 varies (Resolve/Premiere read it; checked only with editors already installed).

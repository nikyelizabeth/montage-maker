# Legal review packet — Montage Mirage codecs & third-party software

**For:** patent / licensing attorney review  
**Prepared:** 2026-11-09 (engineering)  
**Task:** DOCS-SBOM-licence-inventory (1.6.9)  
**Disclaimer:** Facts and open questions only. **Not legal advice. Not a clearance opinion.** Do not treat OS or GPU encoder availability as settling any patent question — they are technical alternatives to investigate.

Full component list: [SBOM.md](./SBOM.md) / [SBOM.json](./SBOM.json). Owner checklist: [LICENCE-ACTIONS.md](./LICENCE-ACTIONS.md). Prior evidence: [../CODEC-LICENSING.md](../CODEC-LICENSING.md).

---

## 1. Product and distribution model

| Field | Current state (engineering) |
|---|---|
| Product | Montage Mirage — Windows Electron desktop app (video montage + Music studio); React UI; native `mm-audio-service.exe` (JUCE) for real-time audio |
| Package version in tree | 1.6.8 (`package.json`); release train working toward 1.6.9 |
| Business model (as stated to engineers) | Proprietary desktop software; free/beta distribution contemplated; commercial sale later; **not** a cloud encoding service today |
| Distribution channel | GitHub releases repo `nikyelizabeth/montage-maker-releases` — **PRIVATE** as of 2026-11-09; new releases created as **DRAFTS** until `planning/legal/PUBLIC-RELEASE-OK` |
| Auto-update | electron-updater against that repo (private repo needs token; manual download for installed copies today) |
| Geography | Not limited in-repo; treat as potential worldwide download until counsel narrows |
| Unit counts | **Unknown / not recorded** in this packet (installs, paid seats, updates) |
| Code signing | Not yet a hard shipping requirement for private drafts; noted as cost decision before wide distribution |

---

## 2. Actual media / codec configuration

### 2.1 Binaries shipped or packaged

| Binary | Version / identity | Licence flags observed | Role |
|---|---|---|---|
| `ffmpeg.exe` (ffmpeg-static 5.3.0) | FFmpeg **6.1.1** essentials_build www.gyan.dev; `--enable-gpl --enable-version3`; includes libx264, libx265, libvpx, libaom, libopus, libmp3lame, NVENC/QSV/AMF hooks, Media Foundation flag | GPL-3.0-or-later | Export, convert, proxies, mix encode — **separate process** |
| `ffprobe.exe` (ffprobe-static 3.1.0) | FFmpeg **4.0.2**; also GPL/version3; **different build** from ffmpeg | GPL binary; MIT npm wrapper | Probe only |
| Electron **ffmpeg.dll** | Electron **45.2.3** / Chromium 156.x; ~3.0 MB DLL; string heuristics hit h264/aac/hevc/vp9/av1/opus/mp3 | Part of Electron/Chromium media stack | In-app `<video>` / Chromium decode — **not** the export encoder |
| `mm-audio-service.exe` | Built from `native/audio-service`; JUCE **9.0.5** static; `JUCE_ASIO=0` in shipping CMake | Proprietary + JUCE EULA | Real-time audio; **does not link FFmpeg** |
| sharp / libvips / heic-decode | sharp 0.35.5; libvips 8.18.7; heic-decode 2.1.0 + libheif | Apache-2.0 / LGPL-3.0 / ISC | Stills, thumbs, HEIC import |

Owner direction (2026-11-09): **build our own** ffmpeg+ffprobe from pinned source and publish corresponding source with each release (task **3495f2**) — not yet completed in this inventory task.

### 2.2 User-visible export formats (from `shared/exportFormats.ts`)

| Id | Label (approx.) | Video | Audio |
|---|---|---|---|
| mp4-h264 (default) | MP4 · H.264 + AAC | H.264 (x264 / NVENC / QSV / AMF) | AAC |
| mp4-hevc | MP4 · HEVC + AAC | HEVC (x265 / NVENC) | AAC |
| mov-prores | Edit master (MOV) / ProRes path | prores_ks | PCM |
| mkv-h264 / mkv-hevc | MKV variants | H.264 / HEVC | AAC |
| webm-vp9 | WebM · VP9 | VP9 (libvpx) | Opus (typical WebM path) |
| mp4-av1 | MP4 · AV1 + AAC | AV1 **NVENC only** in UI | AAC |

Audio quality paths also offer M4A (AAC), MP3 (lame), WAV, FLAC, Opus containers as applicable.

### 2.3 Capability snapshot

See SBOM “Codec capability matrix”. Summary: **import + preview + export + transcode** for H.264, HEVC, AAC, VP9, Opus, FLAC, MP3, ProRes, PCM; AV1 export GPU-only; no Mirage “streaming service.”

### 2.4 Implementation path types (investigate separately)

| Path | Examples in product | Packet note |
|---|---|---|
| Bundled software | libx264, libx265, native AAC in our ffmpeg, libvpx, lame, libopus, prores_ks | Primary patent + GPL copyright focus |
| GPU | NVENC / QSV / AMF via FFmpeg | Technical alternative; **does not automatically clear patents** |
| OS | Media Foundation appears in ffmpeg buildconf; Chromium/OS decode | Technical alternative; **does not automatically clear patents** |
| Electron DLL | Chromium playback | Decode path distinct from export ffmpeg.exe |

---

## 3. Three compliance categories (keep separate)

1. **Copyright / OSS** — GPL FFmpeg (+ x264/x265), LGPL libvips/libheif/LAME, MIT/BSD/Apache/OFL npm & fonts, JUCE EULA redistribution, Electron/Chromium notices.
2. **Codec patents** — Via LA AVC/AAC, Access Advance / Via LA HEVC, AOMedia/Sisvel AV1, WebM/Opus grants, etc.
3. **Trademarks / compatibility** — VST, ASIO, “ProRes” display naming (user-facing “Edit master (MOV)”), brand marks.

---

## 4. Patent programmes — published terms captured

| Codec | Programme | Published terms (summary) | URL | Date read | Verified? |
|---|---|---|---|---|---|
| H.264/AVC | Via LA AVC — PC software end-user/OEM | First 100,000 units/yr **$0** (one entity in group); then **$0.20**/unit to 5M; then $0.10; enterprise caps on page | https://www.via-la.com/licensing-programs/avc-h-264/ | 2026-11-09 | verified |
| AAC | Via LA AAC | Volume table from **$0.98**/unit (first 500k) — **no $0 free tier** on that schedule; initial fee **$15,000** or **$1,000** small entity; PC Software pricing “still available” if Via LA approves category | https://www.via-la.com/licensing-programs/aac/ | 2026-11-09 | verified |
| HEVC | Access Advance FAQ / VCL Advance | Free downloads **generally need a licence**; contact for exceptions; pool landscape may include multiple administrators / unpooled holders | https://accessadvance.com/faq/ | 2026-11-09 | verified |
| AV1 | AOMedia | Royalty-free licence / patent policy | https://aomedia.org/about/legal/ | 2026-11-06 / noted 2026-11-09 | verified |
| AV1 | Sisvel (separate) | Existence noted; detailed terms **not** fetched | sisvel.com | 2026-11-09 | unverified |
| VP9 / Opus / MP3 / FLAC | See SBOM | Grants / historic end / common royalty-free practice — not clearance | SBOM.md | 2026-11-06–09 | mixed |

---

## 5. Other third-party obligations (non-codec)

| Component | Issue for counsel |
|---|---|
| JUCE 9.0.5 | Starter tier &lt;$20k / 12 months; Indie/Pro above; §2.3 vs distributing alongside GPL FFmpeg; attribution / publicity opt-out |
| ASIO SDK 2.3.4 | Proprietary agreement signed+submitted; countersignature pending; **no public ASIO build** until `ASIO-EXECUTED` |
| VST3 | MIT since 3.8; host not shipping; trademark guidelines when marketing VST |
| sharp/libvips/libheif | LGPL notice + replaceability in Electron asarUnpack layout |
| Fonts | SIL OFL 1.1 (Inter, Space Grotesk, Share Tech Mono, Courier Prime) |

---

## 6. Open questions for counsel

1. Does distributing a **desktop installer** that embeds GPL `ffmpeg.exe`/`ffprobe.exe` plus a proprietary Electron app and JUCE service meet GPL obligations if corresponding source for **both** binaries is offered for ≥3 years? What must the offer text say?
2. Does the **ffprobe 4.0.2** gap create current non-compliance for private drafts, or only for public distribution?
3. For **H.264**, does Mirage fit Via LA’s “PC software sold to end users” category? What is a “unit” (download, install, MAU, paid seat)? Do free betas count?
4. For **AAC**, is Via LA licensing required for encode, decode, or both when AAC is default export audio? Can “PC Software” pricing apply? Interaction with Chromium’s AAC decode in Electron?
5. For **HEVC**, which pools/holders apply to software-only encode/decode distributed as a free download vs paid app? Does Access Advance’s “generally need a licence” FAQ control?
6. Do **NVENC/QSV/AMF** or **OS** encoders change any of (3)–(5), or only the copyright/implementation story?
7. Does swapping Electron to a **no-proprietary-codecs ffmpeg.dll** materially change patent exposure for playback-only?
8. Is **JUCE Starter** compatible with shipping GPL FFmpeg as a sibling process in the same installer?
9. Recommended **EULA / privacy** minimum before any public download page?
10. Any **export-control / regional** limits counsel recommends before PUBLIC-RELEASE-OK?

### 6.1 Future Montage Runtime / SDK (engineering questions — not product today)
Added by ARCH-platform-readiness-assessment (2026-11-09). Boundary goal only: a separately distributable Runtime/SDK after the suite is reliable, preferred, and paid for. **No implementation or redistribution claimed.**

11. **JUCE:** Which licence tier and terms allow redistributing an SDK or headless Runtime binary that embeds/static-links JUCE (as `mm-audio-service` does today)? Does Starter/Indie/Pro change if the Runtime is licensed separately from the Studio app?
12. **GPL FFmpeg:** Confirm the permanent rule that `ffmpeg`/`ffprobe` remain **sibling executables** never linked into a proprietary Runtime; what corresponding-source / offer text is required if Runtime+ffmpeg ship in one installer vs separate downloads?
13. **VST3 (MIT since 3.8):** Hosting in a redistributable Runtime/SDK — trademark/logo obligations beyond notices already planned for the app?
14. **ASIO SDK 2.3.4:** Does the proprietary agreement (signed; countersignature pending; see `planning/legal/ASIO-STATUS.md`) cover redistribution of an ASIO-enabled Runtime/SDK to third parties, or only end-user Mirage builds? (Owner rule: no public ASIO build until `ASIO-EXECUTED`.)
15. **Tracktion / other audio middleware:** Any copyleft or redistribution constraints if evaluated later for the Runtime?
16. **Models / AI plugins / third-party effects** shipped or loaded by a Runtime: redistribution, warranty, and indemnity questions for an SDK licensee?

### 6.2 Apple ProRes / Edit master (MOV) — trademark & authorization (LEGAL-rename-prores-and-vendor-tag, 2026-11-10)

**Engineering facts (not legal conclusions):**
- User-facing UI label is **Edit master (MOV)**; internal id remains `mov-prores` / codec `prores`; encoder is FFmpeg **`prores_ks`** (independent implementation). Files remain ProRes-format video for interoperability.
- Product UI/marketing must not write “ProRes”. Technical inspection, diagnostics, developer docs, notices and this packet keep the true codec identity.
- `-vendor apl0` was removed from encoder args (it labelled streams as Apple-encoded). FFmpeg’s default vendor tag is used.
- Apple lists **ProRes** as a registered trademark and describes FFmpeg-based ProRes implementations as **unauthorized implementations** on Apple’s ProRes product/FAQ pages (cite when reviewing: https://support.apple.com/en-gb/118584 and Apple ProRes FAQ; date checked by counsel). Contact: Apple ProRes Program Office — **ProRes@apple.com**.
- Public-safe distribution profile (**3514d**) should be able to **hide Edit master export** if counsel advises.

**Open questions for counsel / Apple:**
17. Is licensing/authorization required to **distribute** an FFmpeg `prores_ks` encoder publicly (desktop installer), even when the UI does not use the “ProRes” trademark?
18. Is a compatibility phrase such as **“ProRes-compatible”** (or similar) allowed in UI, help, or marketing, or must the product avoid all ProRes word marks outside technical/legal notices?
19. Does omitting `-vendor apl0` (no Apple vendor fourcc claim) change Apple’s unauthorized-implementation position, or is authorization still required solely because the bitstream format is ProRes?
20. If authorization is refused or impractical, confirm that build-time hiding/removal of Edit master (3514d) is the correct public-safe approach; preferred interim alternatives for owners: DNxHR via FFmpeg, FFV1/lossless, H.264/HEVC intra.

### 6.3 Codec alternatives (RESEARCH-codec-alternatives-feasibility 3514e + sources-and-interop 3514ec, 2026-11-11)

Engineering background: [CODEC-ALTERNATIVES.md](CODEC-ALTERNATIVES.md) (decision matrix; §7 lists the primary pages that are still to be quoted. 3514ec had no web access, so no licence text is quoted yet) and [../benchmarks/codec-alternatives-1.6.10.md](../benchmarks/codec-alternatives-1.6.10.md) §7–9 (long-form runs, VLC/Chromium interop). No statement below is a legal conclusion.

**(1) Copyright / open-source licences**
21. Past tester builds shipped the unused gyan `ffmpeg-static` 6.1.1 and `ffprobe-static` 4.0.2 binaries (removed from packaging in 3514eb, commit c3e1c5fb). What source-offer or remediation obligation remains for builds already distributed?
22. FFmpeg's own `dnxhd`, `cfhd`, `ffv1`, `utvideo` encoders are part of our GPL FFmpeg build. Is any obligation needed beyond the existing corresponding-source archive?
23. If a public build ships Electron's no-proprietary `ffmpeg.dll` (LGPL Chromium FFmpeg) instead of the default one, what notice/replaceability steps does LGPL dynamic linking require for it?

**(2) Codec patents and agreements**
24. VC-3 / DNxHR: does encoding DNxHR with an independent implementation (FFmpeg) fall under any Avid or SMPTE patent programme, for free and for paid distribution?
25. CineForm: does GoPro's licence for its SDK give any patent comfort for FFmpeg's independent `cfhd` implementation, or only for GoPro's code?
26. FFV1 (RFC 9043), UT Video, PNG/TIFF/OpenEXR/DPX: any known patent programme that applies to encoding or decoding them?
27. Chromium `ffmpeg.dll` with proprietary codecs (default Electron build): does shipping it count as distributing H.264/HEVC/AAC **decoders** that need a licence? Engineering fact (3514ec): Mirage's editor preview plays H.264 `.mp4` and AAC `.m4a` preview copies through it, so removing it means changing preview proxies to WebM first.
28. Media Foundation (`h264_mf`, `hevc_mf`): when the encoder is the OS's or the GPU vendor's MFT, does Mirage need its own AVC/HEVC/AAC licence for calling it?
29. OpenH264: does Cisco's binary licence (binary downloaded from Cisco to the user's device) plus the AVC notice cover professional/commercial use by our users?
30. Opt-in unit counting (original item 30): if a royalty-bearing encoder is enabled only when the user opts in, can units be counted per opt-in rather than per install?
31. Insurance (original item 31): is patent-infringement insurance available or advisable for a free/beta desktop distribution?
32. Per-country AVC/HEVC/AAC patent expiry (original item 13): which countries and dates does counsel confirm? (Owner rule: no release milestone based on presumed expiry.)
33. Third-party encoding services, vendor codec packs and commercial SDKs (MainConcept and similar): do their licences include indemnity, and which distribution forms do they cover? (Quotes to be collected first; nothing is bought or signed.)

**(3) Trademarks, certification, compatibility**
34. May "DNxHR", "Avid", "CineForm", "GoPro", "AV1", "VP9" appear in the UI or help (compare the ProRes rule: true identity in diagnostics/docs, neutral user-facing names)?
35. May help pages state measured compatibility facts (e.g. "plays in VLC 3; does not play in Mirage's built-in Player without a preview copy") without vendor approval?

### 6.4 JPEG 2000 and cinema delivery (FEATURE-jpeg2000-and-cinema-delivery, 2026-11-11)

Engineering facts: masters and stills use **FFmpeg's own `jpeg2000` encoder/decoder** inside our self-built FFmpeg (LGPL source in the GPL build; already covered by the corresponding-source archive). **OpenJPEG (`libopenjpeg`, BSD-2-Clause) is not in our build** (FFMPEG-COMPLIANCE.md minimal plan) and was only benchmarked through the unused `ffmpeg-static` binary. Registry backend `jpeg2000`: private profile only, public-safe off, patent status "pending review". Digital Cinema Package / IMF output is a **plan only** ([planning/design/CINEMA-DELIVERY.md](../../planning/design/CINEMA-DELIVERY.md)). No statement below is a legal conclusion.

**(1) Copyright / open-source licences**
36. FFmpeg `jpeg2000` (LGPL-2.1+ files in a GPL build): any obligation beyond the existing corresponding-source archive? If OpenJPEG (BSD-2-Clause) is added later for speed, is the BSD notice in DEPENDENCIES/notices enough?
37. DCP tooling studied for the plan (DCP-o-matic, libdcp, asdcplib): DCP-o-matic/libdcp are GPL-2.0+ (study only, no code copied); asdcplib is BSD-3-Clause (engineering knowledge, licence files not re-read this session: **unverified**). Confirm that a later AS-DCP MXF writer may use asdcplib under BSD terms alongside our proprietary app.

**(2) Codec patents and agreements**
38. JPEG 2000 Part 1 (ISO/IEC 15444-1) was intended to be implementable royalty-free (committee declarations), but neither the FFmpeg nor the OpenJPEG licence grants third-party patent rights. Is there any known programme or holder that applies to encoding/decoding Part 1 codestreams, free or paid distribution?
39. DCI / SMPTE ST 429 (DCP) and ST 2067 (IMF) documents are copyrighted standards sold by SMPTE; implementing them is an engineering question, but does buying/reading them carry any licence condition for a commercial implementation? (Nothing is bought; owner decision.)
40. KDM encryption (AES-128, RSA certificates, SMPTE ST 430-1/2): any export-control or certificate-authority requirement for software that writes encrypted DCPs and KDMs?

**(3) Trademarks, certification, compatibility**
41. May the UI say "DCP", "Digital Cinema Package", "DCI-compliant" or "IMF" without DCI LLC certification or SMPTE approval? Engineering proposal: neutral wording ("Cinema package (DCP), unverified") until a validator passes and counsel answers.

---

## 7. Product constraints from owner (do not “fix” in software alone)

- Keep **H.264, HEVC, AAC** in product plans; keep **AV1 / Opus / VP9** available **without** labelling them risk-free.
- No purchase or licence execution by agents.
- Public binaries must eventually use build-time profiles if encoders are disallowed (3514d) — hiding a UI toggle is not enough.
- This packet does not authorize PUBLIC-RELEASE-OK.

---

## 8. Attachments / evidence paths in repo

- `docs/legal/SBOM.md`, `docs/legal/SBOM.json`
- `docs/CODEC-LICENSING.md`, `docs/codec-evidence/*`
- `docs/THIRD-PARTY-AUDIO.md`
- `docs/DEPENDENCIES.md`, `src/shared/notices.ts`
- `planning/legal/PUBLIC-DISTRIBUTION.md`, `planning/legal/ASIO-STATUS.md`

# Software Bill of Materials (legal inventory)

Generated: 2026-11-14T11:35:16.263Z
App package.json version: 1.6.10

**Engineering inventory only — not legal advice, patent clearance, or compliance certification.**
Keep three compliance categories separate: (1) copyright / OSS, (2) codec patents, (3) trademarks / compatibility.

Companion docs: [LICENCE-ACTIONS.md](./LICENCE-ACTIONS.md), [LEGAL-REVIEW-PACKET.md](./LEGAL-REVIEW-PACKET.md), [../CODEC-LICENSING.md](../CODEC-LICENSING.md), [../THIRD-PARTY-AUDIO.md](../THIRD-PARTY-AUDIO.md), [../DEPENDENCIES.md](../DEPENDENCIES.md).
Machine-readable twin: [SBOM.json](./SBOM.json). CycloneDX npm check remains `npm run sbom -- --check`.

## Summary counts

| Bucket | Count |
|---|---|
| totalComponents | 102 |
| npmProduction | 75 |
| nonNpm | 27 |
| flag:attribution-only | 71 |
| flag:codec-patent-pool | 14 |
| flag:copyleft | 25 |
| flag:unknown/unverified | 4 |
| flag:revenue-tiered | 3 |
| flag:proprietary | 6 |
| flag:trademark-guidelines | 3 |

## Flag legend

| Flag | Meaning |
|---|---|
| copyleft | GPL / LGPL / AGPL / MPL obligations may apply |
| attribution-only | MIT / BSD / Apache / OFL / ISC style notice |
| unknown/unverified | Licence or provenance not confirmed |
| proprietary | Closed / EULA / SDK agreement |
| revenue-tiered | Fees depend on revenue (e.g. JUCE) |
| trademark-guidelines | Name/logo rules beyond copyright |
| codec-patent-pool | Patent programme may apply; see patent table |

## Components

| Name | Version | Category | Licence | Flags | Notes |
|---|---|---|---|---|---|
| Electron (+ Chromium + Node) | 45.3.2 | runtime-shell | MIT (Electron); Chromium/Node carry own OSS licences in LICENSES.chromium.html | attribution-only, codec-patent-pool | Shell for the product. Packaged Chromium media may decode H.264/AAC etc. via ffmpeg.dll — patent questions are separate from MIT copyright. |
| Electron/Chromium ffmpeg.dll | 45.3.2 | runtime-media | FFmpeg stack inside Electron build (verify per Electron release notes); Electron MIT wraps distribution | copyleft, codec-patent-pool, unknown/unverified | Packaged Chromium/Electron media stack uses this ffmpeg.dll (decode/playback), separate from app ffmpeg.exe/ffprobe.exe used for export/convert/probe. String hits are heuristic only — not a full decoder list. electron-bu |
| ffmpeg.exe (self-built, public-safe LGPL profile) | ffmpeg version 6.1.1-montage-mirage Copyright (c) 2000-2023 the FFmpeg developers | bundled-binary | LGPL-3.0-or-later (--enable-version3; no --enable-gpl, --enable-nonfree, x264, x265 or LAME) | copyleft, codec-patent-pool | Separate process spawned by main, replaceable by the user. Built from pinned source (scripts/ffmpeg/versions.json + profiles.json); LGPL/GPL texts and NOTICE-FFmpeg.txt ship next to it; corresponding source archive attac |
| ffprobe.exe (self-built, public-safe LGPL profile) | ffprobe version 6.1.1-montage-mirage Copyright (c) 2007-2023 the FFmpeg developers | bundled-binary | LGPL-3.0-or-later (--enable-version3; no --enable-gpl, --enable-nonfree, x264, x265 or LAME) | copyleft, codec-patent-pool | Separate process spawned by main, replaceable by the user. Built from pinned source (scripts/ffmpeg/versions.json + profiles.json); LGPL/GPL texts and NOTICE-FFmpeg.txt ship next to it; corresponding source archive attac |
| JUCE | 9.0.5 | native-vendored | JUCE 9 EULA (Starter free while revenue < US$20,000 / prior 12 months; Indie/Pro paid tiers) | revenue-tiered, proprietary | Statically linked into mm-audio-service.exe (extraResources). §2.3 restricts placing Framework under source-disclosing licences — counsel must review with GPL FFmpeg packaging. See docs/THIRD-PARTY-AUDIO.md. |
| Steinberg VST3 SDK (when plugin hosting ships) | vendored with JUCE 9.0.5 tree; product host not shipping yet | native-sdk | MIT (VST 3.8+; JUCE vendors LICENSE.txt MIT) | attribution-only, trademark-guidelines | Copyright+licence text must ship in notices when hosting links. VST trademark/logo: separate Steinberg Usage Guidelines. No VST3 host in current product journeys (see DAW-FEATURE-MATRIX). |
| Steinberg ASIO SDK | 2.3.4 (opt-in builds only; never committed) | native-sdk | Proprietary Steinberg Licensing Agreement | proprietary, trademark-guidelines | Agreement signed+submitted 2026-11-09; awaiting countersignature. Shipping builds keep JUCE_ASIO=0 until planning/legal/ASIO-EXECUTED. WASAPI always remains. |
| mm-audio-service.exe | built from native/audio-service | native-binary | Proprietary app binary; embeds JUCE under EULA | proprietary, revenue-tiered | Packaged via electron-builder extraResources. Real-time audio; no FFmpeg link. |
| mm-plugin-scanner.exe | built from native/audio-service (DAW-E2) | native-binary | Proprietary app binary; embeds JUCE under EULA and the VST3 SDK (MIT, vendored by JUCE) | proprietary, revenue-tiered, attribution-only, trademark-guidelines | Packaged via electron-builder extraResources. Short-lived child of main that reads one VST3 file per run; VST3 SDK copyright/licence text must stay in shipped notices; VST3 trademark usage guidelines apply. |
| sharp + bundled libvips (+ codecs) | sharp 0.35.5; libvips 8.18.7 | image-stack | sharp Apache-2.0; libvips LGPL-3.0 (dynamic/bundled native); transitive codecs vary (aom, heif/libheif, mozjpeg, webp, …) | copyleft, attribution-only, codec-patent-pool | Used for stills/thumbs. LGPL obligations (dynamic linking / replaceability / notices) need counsel confirmation for the packaged layout. HEIC via libheif also appears through heic-decode. |
| heic-decode (+ libheif) | 2.1.0 | image-stack | ISC (wrapper); libheif LGPL-3.0 | copyleft, attribution-only, codec-patent-pool | HEIC/HEIF import path. Patent questions for HEVC-in-HEIC are separate from LGPL copyright. |
| Inter | bundled woff2 via fontsource | font | SIL Open Font License 1.1 | attribution-only | Offline via src/renderer/src/fonts/fonts.css |
| Space Grotesk | bundled woff2 via fontsource | font | SIL Open Font License 1.1 | attribution-only | Offline via src/renderer/src/fonts/fonts.css |
| Share Tech Mono | bundled woff2 via fontsource | font | SIL Open Font License 1.1 | attribution-only | Offline via src/renderer/src/fonts/fonts.css |
| Courier Prime | bundled woff2 via fontsource | font | SIL Open Font License 1.1 | attribution-only | Offline via src/renderer/src/fonts/fonts.css |
| App / installer / taskbar icons (A4 tile) | designs/concept LogoOptical / LogoLockup | brand-assets | Proprietary Montage Mirage brand assets | proprietary | Owner brand rules: A1 Sharp Peaks mark + MONTAGE MIRAGE wordmark; A4 tile as app icon. |
| Demo / sample / fixture content | repo fixtures under planning/app and test/ | content | Mostly internal test fixtures; verify before any public demo pack ships | unknown/unverified | No separate commercial sample library shipped in the app package today. Any future demo media needs its own licence row. |
| AI / ML model weights | none shipped in current package | ai-ml | n/a | attribution-only | If weights are added later, record licence + redistribution terms before packaging. |
| libx264 | as compiled into bundled ffmpeg 6.1.1 essentials (gyan) | codec-implementation | GPL (x264) | copyleft, codec-patent-pool | H.264 software encode |
| libx265 | as compiled into bundled ffmpeg 6.1.1 essentials (gyan) | codec-implementation | GPL (x265) | copyleft, codec-patent-pool | HEVC software encode |
| libvpx | as compiled into bundled ffmpeg 6.1.1 essentials (gyan) | codec-implementation | BSD-style (WebM) | attribution-only, codec-patent-pool | VP8/VP9 |
| libaom | as compiled into bundled ffmpeg 6.1.1 essentials (gyan) | codec-implementation | BSD-2 + Alliance patents policy | attribution-only, codec-patent-pool | AV1 (compiled; product export uses NVENC) |
| libopus | as compiled into bundled ffmpeg 6.1.1 essentials (gyan) | codec-implementation | BSD + patent grant | attribution-only, codec-patent-pool | Opus audio |
| libmp3lame | as compiled into bundled ffmpeg 6.1.1 essentials (gyan) | codec-implementation | LGPL (LAME) | copyleft | MP3 encode |
| native aac (FFmpeg) | as compiled into bundled ffmpeg 6.1.1 essentials (gyan) | codec-implementation | FFmpeg (part of GPL build here) | copyleft, codec-patent-pool | AAC encode/decode in FFmpeg |
| NVENC/QSV/AMF (via FFmpeg) | as compiled into bundled ffmpeg 6.1.1 essentials (gyan) | codec-implementation | Vendor SDK / driver; FFmpeg wrappers | proprietary, codec-patent-pool | GPU encode through vendor libs |
| Media Foundation (FFmpeg build flag) | as compiled into bundled ffmpeg 6.1.1 essentials (gyan) | codec-implementation | OS component; not a Mirage encoder product path today | unknown/unverified, codec-patent-pool | OS media interfaces in buildconf |

### npm production packages (75)

Full list in SBOM.json `components` where `category=npm-production`. Direct dependencies:

- `@fontsource/courier-prime@5.3.0` — OFL-1.1 [attribution-only]
- `@fontsource/inter@5.3.0` — OFL-1.1 [attribution-only]
- `@fontsource/share-tech-mono@5.3.0` — OFL-1.1 [attribution-only]
- `@fontsource/space-grotesk@5.3.0` — OFL-1.1 [attribution-only]
- `electron-updater@6.8.11` — MIT [attribution-only]
- `ffmpeg-static@5.3.0` — GPL-3.0-or-later [copyleft]
- `ffprobe-static@3.1.0` — MIT [attribution-only]
- `hash-wasm@4.13.0` — MIT [attribution-only]
- `heic-decode@2.1.0` — ISC [attribution-only]
- `immer@11.2.10` — MIT [attribution-only]
- `sharp@0.35.5` — Apache-2.0 [attribution-only]

## Electron ffmpeg.dll vs app ffmpeg/ffprobe

| Binary | Role | Identity |
|---|---|---|
| ffmpeg.exe | export / convert / encode | ffmpeg version 6.1.1-montage-mirage Copyright (c) 2000-2023 the FFmpeg developers; sha256 `53524504dd5095f3cb6885ad05a4e9050798582683e09f05056ea204577d7112` |
| ffprobe.exe | probe | ffprobe version 6.1.1-montage-mirage Copyright (c) 2007-2023 the FFmpeg developers; sha256 `690ded46fe944cfc9a2d805107c816ef1fe5ecd0aaf9483c36c229bf5a6466e7` |
| Electron ffmpeg.dll | Chromium playback/decode | Electron 45.3.2; sha256 `8d53e5f607e362b5420a165424a5b07d70ff8ab3e5af23be0e790158d8c79235`; bytes 3097600 |

Decoder string-hit heuristic on ffmpeg.dll (not a certified codec list):

```
{
  "h264": 2,
  "H264": 2,
  "aac": 6,
  "AAC": 9,
  "hevc": 1,
  "HEVC": 2,
  "vp9": 1,
  "VP9": 3,
  "av1": 3,
  "AV1": 5,
  "opus": 56,
  "mp3": 6
}
```

electron-builder can replace this DLL with Electron's no-proprietary-codecs build; testing that swap is tracked as 3514e (not done here).

## Codec capability matrix (product paths)

| Codec | Import | Preview/play | Export | Transcode | Record | Stream |
|---|---|---|---|---|---|---|
| H.264 / AVC | yes (FFmpeg decode; Chromium playback may also) | yes | yes (default mp4-h264; mkv-h264) | yes | indirect (capture/encode paths use H.264 where selected) | not a Mirage streaming service; N/A product feature |
| HEVC / H.265 | yes (FFmpeg; HEIC stills via libheif) | yes where decoded | yes (mp4-hevc / mkv-hevc; CPU x265 or hevc_nvenc) | yes | possible if selected | N/A |
| AAC | yes | yes | yes (default with H.264/HEVC/AV1 MP4/MKV; M4A) | yes | as selected in audio export | N/A |
| AV1 | yes (decode) | yes where supported | yes (mp4-av1 via NVENC only in product UI) | limited (no CPU export offered) | no dedicated path | N/A |
| VP9 | yes | yes | yes (webm-vp9, libvpx CPU) | yes | no | N/A |
| Opus | yes | yes | yes (Ogg/WebM/MKV audio paths) | yes | as selected | N/A |
| FLAC | yes | yes | yes (audioQuality + Music mix DAW-D17) | yes | as selected | N/A |
| MP3 | yes | yes | yes (libmp3lame; Music mix) | yes | as selected | N/A |
| ProRes (user label: Edit master MOV) | decode via FFmpeg where compiled | yes where decoded | yes (mov-prores / prores_ks) | yes | no | N/A |
| PCM / WAV / RF64 | yes | yes | yes (audio + native WAV writer) | yes | yes (journal/float paths) | N/A |

### Implementation paths (copyright vs patents kept separate)

#### H.264 / AVC

| Path | Implementation | Copyright licence (impl) |
|---|---|---|
| software | libx264 in bundled ffmpeg.exe | GPL (x264) inside GPL FFmpeg |
| GPU | h264_nvenc / h264_qsv / h264_amf via FFmpeg | vendor + FFmpeg |
| OS | Media Foundation flag in buildconf; no dedicated MF exporter product path | OS |
| Chromium | Electron ffmpeg.dll decode for <video> | Electron/Chromium FFmpeg build |

Patent notes: Via LA AVC/H.264 PC-software category published: first 100,000 units/yr $0 then $0.20/unit (verified page read 2026-11-09). Applicability to this app = owner/counsel.

#### HEVC / H.265

| Path | Implementation | Copyright licence (impl) |
|---|---|---|
| software | libx265 in ffmpeg.exe | GPL (x265) |
| GPU | hevc_nvenc | vendor + FFmpeg |
| image | libheif / heic-decode for HEIC | LGPL-3.0 libheif |

Patent notes: Via LA HEVC/VVC + Access Advance VCL/HEVC programmes; Access Advance FAQ (read 2026-11-09): free downloads generally need a licence (contact for exceptions). Unpooled holders may exist. Keep in product plans; counsel decides.

#### AAC

| Path | Implementation | Copyright licence (impl) |
|---|---|---|
| software | FFmpeg native aac encoder/decoder in GPL build | FFmpeg (GPL build) |
| Chromium | Electron ffmpeg.dll may decode AAC | Electron/Chromium |

Patent notes: Via LA AAC: NO free unit tier on published consumer schedule ($0.98/unit first 500k); initial fee $15,000 or $1,000 small entity; PC-software pricing exists if Via LA approves category (FAQ read 2026-11-09).

#### AV1

| Path | Implementation | Copyright licence (impl) |
|---|---|---|
| GPU | av1_nvenc | vendor + FFmpeg |
| software | libaom compiled in ffmpeg but not offered as CPU export | BSD-style + AOMedia |

Patent notes: AOMedia royalty-free licence + patent policy; Sisvel runs a separate AV1 programme. Do NOT label risk-free.

#### VP9

| Path | Implementation | Copyright licence (impl) |
|---|---|---|
| software | libvpx-vp9 | BSD-style (WebM) |

Patent notes: WebM licences + additional patent grant; external claims (e.g. VDP) need review. Not labelled risk-free.

#### Opus

| Path | Implementation | Copyright licence (impl) |
|---|---|---|
| software | libopus in ffmpeg | BSD + Opus patent grant |

Patent notes: Official Opus licence/patent grants — review grant conditions; not universal clearance.

#### FLAC

| Path | Implementation | Copyright licence (impl) |
|---|---|---|
| software | FFmpeg flac | FFmpeg (GPL build) |

Patent notes: Generally treated as royalty-free historically; still separate copyright obligations for the implementation.

#### MP3

| Path | Implementation | Copyright licence (impl) |
|---|---|---|
| software | libmp3lame in ffmpeg | LAME LGPL + FFmpeg GPL build |
| native | JUCE MP3 format disabled in current CMake | n/a (not linked) |

Patent notes: Historic Fraunhofer programme ended (pages cited in CODEC-LICENSING.md). Copyright remains.

#### ProRes (user label: Edit master MOV)

| Path | Implementation | Copyright licence (impl) |
|---|---|---|
| software | FFmpeg prores_ks | FFmpeg; not Apple certification |

Patent notes: Apple authorized products/licensing pages exist; no Apple authorization claimed. User-facing name is Edit master (MOV); keep true codec identity in docs/diagnostics.

#### PCM / WAV / RF64

| Path | Implementation | Copyright licence (impl) |
|---|---|---|
| software | FFmpeg pcm_* | FFmpeg |
| native | audio-service / main WAV writer | proprietary app |

Patent notes: Typically not in video patent pools; still inventory for completeness.

## Patent programmes (published terms; not clearance)

| Codec | Programme | Terms (summary) | Source | Date read | Status |
|---|---|---|---|---|---|
| H.264 / AVC | Via LA AVC/H.264 Patent Portfolio License — PC software (end user/OEM, not OS) | First 1–100,000 units/year $0 (one legal entity in affiliated group); units 100,001–5,000,000 $0.20; above 5M $0.10; enterprise caps listed on page. | https://www.via-la.com/licensing-programs/avc-h-264/ | 2026-11-09 | verified |
| AAC | Via LA AAC Patent License | Published volume table starts at $0.98/unit for first 500,000 (no $0 free tier on that schedule). Initial fee $15,000; small entity $1,000 (≤15 employees and <US$1M annual gross). PC Software pricing remains available if Via LA approves the category (exact PC rates not republished on FAQ — request sample). | https://www.via-la.com/licensing-programs/aac/ | 2026-11-09 | verified |
| HEVC | Via LA HEVC/VVC (historical listing) / Access Advance VCL Advance | Access Advance FAQ: free downloads generally need a licence; contact for exceptions. Multiple pools/unpooled holders possible. Rates not treated as settled here. | https://accessadvance.com/faq/ | 2026-11-09 | verified |
| HEVC | Access Advance VCL Advance programme page | Pool consolidation note (Via LA HEVC/VVC acquired into VCL Advance) — confirm current administrators with counsel. | https://accessadvance.com/licensing-programs/vcl-advance/ | 2026-11-09 | verified |
| AV1 | AOMedia patent licence / legal policy | AOMedia royalty-free licence intent; still review grant text. Sisvel runs a separate AV1 programme (external claim). | https://aomedia.org/about/legal/ | 2026-11-06 (CODEC-LICENSING) / noted again 2026-11-09 | verified |
| AV1 | Sisvel AV1 (separate) | Separate programme from AOMedia — existence noted; terms not fetched in detail this pass. | https://www.sisvel.com/ | 2026-11-09 | unverified |
| VP9 | WebM licence + additional patent grant | Implementation grants + possible external pools (e.g. VDP) — review separately. | https://www.webmproject.org/license/ | 2026-11-06 | verified |
| Opus | Opus licence and patent grants | BSD-style + patent grant conditions on opus-codec.org. | https://www.opus-codec.org/license/ | 2026-11-06 | verified |
| MP3 | Fraunhofer historic MP3 programme (ended) | Licensing programme ended per Fraunhofer pages; copyright for LAME/FFmpeg remains. | https://www.iis.fraunhofer.de/en/ff/amm/lizenz/mp3.html | 2026-11-06 | verified |
| FLAC | n/a (no active patent pool cited) | Treated as royalty-free in common industry practice; not a clearance opinion. | https://xiph.org/flac/ | 2026-11-09 | unverified |

## Distribution regions

Current public distribution status: releases repo is PRIVATE; new releases are DRAFTS until planning/legal/PUBLIC-RELEASE-OK (see planning/legal/PUBLIC-DISTRIBUTION.md). Download regions for a future public release are not fixed in-repo — treat worldwide internet distribution as in-scope for patent questions unless counsel narrows. Counts (installs/units) not recorded in this inventory.

## Regeneration

```
npm run sbom:legal -- --ffmpeg-dir vendor/ffmpeg-public-safe
```

This inventory probes the public-safe (LGPL) FFmpeg that release builds ship. The codec matrix above still lists the private-build implementations (libx264, libx265, libmp3lame); those encoders are not inside the public-safe binary (see the `buildconf` above and docs/CODEC-LICENSING.md "Public-safe release profile").

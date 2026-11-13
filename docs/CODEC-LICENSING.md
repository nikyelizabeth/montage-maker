# Codec, container and binary licensing evidence

**Status:** HEVC encode: off in public-safe profile (owner decision 2026-11-10); on in private builds.

Audit2026-11-06 (CL-1/2). **Needs owner/legal review** before distribution decisions, especially paid distribution. This is engineering inventory and evidence, not a legal conclusion, patent-clearance opinion or compliance certification. No export defaults, codecs, FFmpeg build, runtime dependencies or licence agreements are changed. Free distribution does not automatically remove copyright/patent obligations.

## Binary identity and build configuration

| Component | Actual Windows binary evidence | Scope |
|---|---|---|
| Self-built `ffmpeg.exe` (3495f2) | FFmpeg **6.1.1-montage-mirage**; GCC 16.2.0 (MSYS2); `--enable-gpl --enable-version3`; product libs + NVENC/QSV/AMF hooks; built via `npm run build:ffmpeg` | Separate executable spawned by main; not linked into JUCE; preferred path `resources/ffmpeg/` / `vendor/ffmpeg/` / `artifacts/ffmpeg/bin/` |
| Self-built `ffprobe.exe` (3495f2) | **Same** 6.1.1-montage-mirage tree as ffmpeg.exe | Probe executable; corresponding source is the same archive |
| Self-built macOS `ffmpeg`/`ffprobe` (PQ5, `scripts/ffmpeg/mac-build.sh`, unverified until the first Mac CI run) | Same pinned 6.1.1-montage-mirage sources and GPL/version3 flags as Windows; `--enable-videotoolbox --enable-audiotoolbox` (Apple OS frameworks, not redistributed) instead of NVENC/AMF/QSV/DXVA; separate executable | Same corresponding-source archive; macOS codec/patent questions are the same **needs legal review** items, no clearance claimed |
| ffmpeg-static / ffprobe-static npm | Dev/fallback only when self-built binaries are absent | Must not be the packaged identity after 3495f2 |

Self-built binaries report `--enable-gpl --enable-version3` with libx264/libx265/libvpx/libaom/libsvtav1/libopus/libmp3lame/libvorbis/libzimg and hardware hooks (ffnvcodec/nvenc/nvdec/cuvid, amf, libvpl, dxva2, d3d11va). Minimal enable list is in [legal/FFMPEG-COMPLIANCE.md](legal/FFMPEG-COMPLIANCE.md) and `scripts/ffmpeg/versions.json`. Corresponding source: `npm run ffmpeg:source` → attach archive per [LEGAL-ffmpeg-source-asset.md](../planning/reports/LEGAL-ffmpeg-source-asset.md). Other-platform binaries require independent inspection before release.

## Public-safe release profile (owner decision 2026-11-13 02:15)

Release builds use the **public-safe** FFmpeg profile; private/dev builds keep the full profile above unchanged. This is an engineering profile for the legal review, not a clearance.

- **Build:** `npm run build:ffmpeg -- --profile public-safe` → `vendor/ffmpeg-public-safe/`. Flags come from `scripts/ffmpeg/profiles.json` + `versions.json` (`configureFlagsFor('public-safe', 'win')`, checked by `test/codecBackends.test.ts`):
  `--enable-version3 --enable-static --disable-shared --disable-autodetect --disable-doc --disable-ffplay --enable-ffprobe --enable-zlib --enable-libvpx --enable-libaom --enable-libsvtav1 --enable-libopus --enable-libvorbis --enable-libzimg --enable-ffnvcodec --enable-nvenc --enable-nvdec --enable-cuvid --enable-amf --enable-libvpl --enable-dxva2 --enable-d3d11va --enable-mediafoundation --disable-encoders --enable-encoder=h264_mf,libsvtav1,libaom_av1,libvpx_vp9,libvpx_vp8,ffv1,png,rawvideo,wrapped_avframe,vnull,anull,ass,aac_mf,libopus,libvorbis,flac,pcm_s16le,pcm_s24le,pcm_s32le,pcm_f32le,pcm_s16be,pcm_s24be --extra-version=montage-mirage` (each encoder is its own `--enable-encoder=` flag).
  No `--enable-gpl`, no `--enable-nonfree`, no libx264/libx265/libmp3lame. With `--enable-version3` the result is LGPL-3.0-or-later.
- **Binary hashes:** recorded here after the first public-safe rebuild that includes Media Foundation. The `vendor/ffmpeg-public-safe` binary on the build PC on 2026-11-13 predates this change (20 encoders, no h264_mf/aac_mf); `npm run ffmpeg:release-gate` refuses it until it is rebuilt.
- **Packaging:** `npm run dist:release` (= `dist.mjs stable --profile=public-safe`) ships `vendor/ffmpeg-public-safe` as `resources/ffmpeg`, leaves out the npm ffmpeg-static/ffprobe-static binaries, and audits the packaged binary and `app.asar`.
- **Release gate:** `npm run ffmpeg:release-gate -- [--resources …] [--assets <draft asset names>]` (`scripts/ffmpeg/release-gate.mjs`) fails on GPL/nonfree/x264/x265 in `-buildconf`, any encoder off the allow-list, missing `h264_mf`/`aac_mf`, a packaged npm static binary, or a missing corresponding-source archive (locally or on the draft release).
- **Encoders in a public-safe build:** H.264 → `h264_mf` (Windows Media Foundation); AAC → `aac_mf` (compiled in; the audio export path is not routed to it yet, see the report); AV1 → SVT-AV1 / libaom; VP9/VP8 → libvpx; Opus/Vorbis/FLAC/PCM; FFV1/PNG for intermediates. HEVC export stays off in public-safe. Former libx264 call sites route by profile: H.264 export → h264_mf, montage segments / lossless temp → FFV1, benchmark sources → VP9 (MKV), demo media → VP9 WebM + Opus, animated WebP → PNG-in-MOV.
- **Decoding (needs legal review):** the public-safe binary keeps FFmpeg's built-in software decoders (h264, hevc, aac, …) for import, probing and thumbnails; `--disable-decoders` is not used. Hardware decode (D3D11VA/DXVA2/NVDEC) is used where the existing proxy/preview paths already choose it; the Chromium preview decodes through Electron's ffmpeg.dll. No decode behaviour was changed for private builds. Whether the software H.264/HEVC/AAC decoders need to be replaced by OS decoders in a public build is a counsel question.

## Product encode/decode/container paths

| Codec / container | Selected implementation and actual product source | Review boundary |
|---|---|---|
| H.264, MP4/MKV; proxy/segment/internal animation |Software libx264; hardware h264_nvenc/h264_qsv/h264_amf in main/encoderArgs.ts, encoders.ts, proxies/render/convert paths; opaque animated WebP conversion uses x264 |Current default behavior unchanged; intermediate encodes count too |
| HEVC, MP4/MKV; HDR |Software libx265; hevc_nvenc where selected; main/encoderArgs.ts HDR tags/profile behavior |No new QSV/AMF HEVC route inferred from build capability |
| AV1, MP4 |Product export uses av1_nvenc when it passes its test, otherwise CPU libsvtav1 (SVT-AV1 1.8.0, BSD-3-Clause-Clear + AOMedia Patent License 1.0), with libaom-av1 (BSD-2-Clause + AOM patent licence) only as the last fallback; main/encoderArgs.ts `av1CpuArgs`. Owner decision 2026-11-10 ("AV1 should have a CPU option") |Both libraries are GPL-compatible for the GPL FFmpeg build; no purchase, no new GPL code. AV1 patents stay a distribution question (3495f3 inventory); do not present AV1 as legally risk-free |
| VP9, WebM |libvpx-vp9 CPU; Opus audio; convert/export/encoderArgs |8-bit product path; HDR restriction remains |
| ProRes, MOV |FFmpeg prores_ks CPU, selected422 profiles/10-bit; encoderArgs/exportFormats |An encoder name/vendor tag is not Apple product certification |
| JPEG 2000, image sequence (.jp2/.j2c) / generic MXF; FFV1 intermediate |"JPEG 2000 master" export (3514mb): the render writes an FFV1 (FFmpeg native, LGPL code) MOV intermediate in the job's work folder, then FFmpeg's native `jpeg2000` encoder (LGPL code, part of the bundled FFmpeg; no OpenJPEG) makes the master with PCM 24-bit sound; shared/jpeg2000.ts, main/jpeg2000Export.ts, exportFormats `j2k-master`. Import decodes .jp2/.j2k/.j2c and MXF with the same FFmpeg. Private build profile only (registry `jpeg2000` not allowed in public-safe) |Part 1 is published as intended royalty-free, but no licence covers third-party patents: legal review packet item 6.4; no clearance claimed. The MXF is FFmpeg's generic MXF muxer, not an AS-DCP/IMF package; user text never says DCP-compliant. No new binary or library |
| AAC, MP4/M4A/MKV |FFmpeg native aac, main/convert/mix and shared/audioQuality.ts |Distinct copyright build obligations and codec patent questions |
| Opus, Ogg/WebM/MKV |libopus selected by audioQuality/convert |Review implementation licence and patent grant terms separately |
| MP3 |libmp3lame in shared/audioQuality.ts; decoding via FFmpeg/browser as applicable |Native JUCE MP3 format disabled in current CMake; do not infer Fraunhofer implementation use. DAW-D17 mix export MP3 uses the bundled FFmpeg libmp3lame (same as shared/audioQuality.ts), 128-320 kbps; no legal conclusion |
| FLAC |FFmpeg flac in audioQuality; lossless container/depth settings |Music mix dialog (DAW-D17) encodes FLAC 16/24 with the bundled FFmpeg `flac` encoder (stdin to stdout, bit-exact); this is not DAW stem support. Same bundled GPL FFmpeg as other audio export; no new binary or library |
| PCM16/24/float32, WAV/RF64/internal raw |FFmpeg pcm_s16le/pcm_s24le/pcm_f32le for conversions/decoding; native engine/main audio-render WAV writer; recording journal stores float samples/encrypted records |Different writer from libav/FFmpeg; journal is not generic media container |
| PNG/JPEG/WebP/GIF/APNG/TIFF/HEIC/HEIF and still pipes |Sharp/libvips and image-worker; heic-decode/libheif; FFmpeg rawvideo/PNG-in-MOV/internal image/frame/GIF paths where selected; main/images/animatedWebp/frameStrip/thumbs and shared/stillGif |Separate underlying libvips/libheif/codec notices/licences; image format support/patents need component review; do not claim every compiled format is offered |
| DNxHD/DNxHR |No explicit chosen exporter found in current src grep; generic FFmpeg decode may accept compiled formats |Capability evidence lists exact binary codec support; no new interchange codec adopted |
| Generic imported codecs/containers |FFmpeg/ffprobe decode/demux/probe; Chromium media element playback and image loaders where appropriate; stream-copy mux when valid |Open-ended inputs are bounded by actual binary/browser capability, not a finite UI picker list; preserve exact decoder/demux lists and platform limitations |
| OS/hardware interfaces |Current Windows encoder selection NVENC/QSV/AMF through FFmpeg; build includes Media Foundation options; Chromium/OS decode may vary |No direct new Media Foundation/VideoToolbox exporter is established by this audit; no claim OS/GPU vendor pays every application patent obligation |

Container registry: shared/exportFormats.ts offers MP4(H.264/HEVC/AV1),MKV(H.264/HEVC),MOV(ProRes),WebM(VP9), and in the Advanced export view of private builds a JPEG 2000 master (image sequence or MXF); audioQuality includes M4A,MP3,WAV,FLAC and internal Ogg Opus. Main extract/split/convert can remux or stream-copy input containers where validated. Image sequences/rawvideo/internal caches have separate paths. See the complete source-hit/capability evidence rather than treating the user-visible list as every accepted decoder.

## Copyright and distribution checklist

[FFmpeg's official legal page](https://ffmpeg.org/legal.html) distinguishes base/library licensing and optional GPL components and provides a compliance checklist. The queried GPL/version3 builds must not be described as an LGPL-only distribution. This project currently runs the binaries separately; whether the complete distribution meets applicable obligations is **needs legal review**, not determined merely by process separation.

| Check | Observed evidence | Gap / action |
|---|---|---|
| Licence text ships |Inspected fresh development app.asar: ffmpeg-static/LICENSE and ffmpeg.exe.LICENSE contain full GPLv3; ffmpeg.exe.README ships; ffprobe-static/LICENSE is the MIT wrapper licence |No clear absent-GPL-text finding for this inspected package; common GPL text is present. Verify each final platform/release artifact and accessibility/attribution requirements |
| About notice |notices.ts identifies GPL FFmpeg; ffprobe notice is clarified in this task to distinguish MIT wrapper from observed GPLv3 Windows binary |No assertion that all other platforms share this binary licence/config |
| Binary provenance |Version/buildconf/hash and shipped README commit/source pointer captured |Archive exact correspondence/build recipes/patches/dependency sources and verified access or compliant offer; upstream homepage/commit alone may not suffice — needs legal review |
| ffprobe source |Actual4.0.2 GPL/version3 binary differs from FFmpeg6.1.1 |Exact builder/dependency/source provenance not established; needs owner/legal remediation plan before claiming compliance |
| Separation |main spawns FFmpeg/ffprobe; JUCE separately compiled into audio service |No conclusion that aggregation/process IPC resolves all licence interaction; review actual packaging, EULA and combined behavior |
| Static external libraries |Buildconf enumerates many third-party components beyond x264/x265 |**Gap closed for inventory (2026-11-09):** full component SBOM + flags in [legal/SBOM.md](legal/SBOM.md) / `SBOM.json` (generator `scripts/legal/sbom.mjs`); owner actions in [legal/LICENCE-ACTIONS.md](legal/LICENCE-ACTIONS.md). Transitive native/image rows included; AI model weights none shipped. Counsel still decides obligations. |
| Distribution web/source offer |Current notice/source pointer and release pipeline evidence only |No newly created binding source offer or claim external hosting is complete; owner/legal determines required exact sources/offer/availability/retention. Owner direction 2026-11-09: self-build FFmpeg + publish source archive (3495f2) before PUBLIC-RELEASE-OK. |
| Electron/Chromium ffmpeg.dll |Packaged Electron 45.2.3 `ffmpeg.dll` probed 2026-11-09 (sha in SBOM); string-hit heuristic shows h264/aac/hevc/vp9/av1/opus/mp3 tokens; distinct from app `ffmpeg.exe`/`ffprobe.exe` |electron-builder can swap Electron’s no-proprietary-codecs ffmpeg build — feasibility/testing is 3514e, not done here. Patent questions for Chromium decode remain open. |
| Codec patent programmes at distribution |Via LA AVC/AAC and Access Advance HEVC FAQ terms re-read 2026-11-09 into SBOM + [legal/LEGAL-REVIEW-PACKET.md](legal/LEGAL-REVIEW-PACKET.md) |Keep H.264/HEVC/AAC in plans; AV1/Opus/VP9 available without “risk-free” labelling. No clearance claimed. |

This task fixes the concrete ambiguous ffprobe notice; it does not fabricate missing corresponding source, accept terms, create an offer or purchase a licence. No unproven allegation that a shipped licence text is absent: it was found inside app.asar. Existing1.6.6 release is not republished manually.

## Patent/licensor questions (not clearance conclusions)

| Codec | Primary/licensor references checked2026-11-06 | Required review |
|---|---|---|
| H.264/AVC |[Via LA AVC program](https://www.via-la.com/licensing-programs/avc-h-264/) |Application encoder/decoder/device/distribution uses and jurisdictions; no assumption free app or hardware path clears it |
| HEVC/H.265 |[Via LA HEVC/VVC](https://www.via-la.com/licensing-programs/hevc-vvc/), [Access Advance VCL](https://accessadvance.com/licensing-programs/vcl-advance/) |Current administrators/program scope and other claimants; needs legal review |
| AAC |[Via LA AAC](https://www.via-la.com/licensing-programs/aac/) |Native FFmpeg implementation licence is separate from codec-use questions; needs legal review |
| AV1 |[AOMedia legal/patent policy](https://aomedia.org/about/legal/), [AV1 patent licence](https://github.com/AOMediaCodec/av1-spec/blob/master/PATENTS.md), [Access Advance VDP](https://accessadvance.com/licensing-programs/vdp-pool/) |AOMedia policy/grants and third-party pool claims have different scope; no blanket patent-free assertion; applicability to this app needs legal review |
| VP9 |[WebM licences](https://www.webmproject.org/license/) and [additional patent grant](https://www.webmproject.org/license/additional/); VDP above |Review implementation grant/conditions and external claims; no automatic all-patent clearance |
| Opus |[Official Opus licence/patent grants](https://www.opus-codec.org/license/) |Review exact component/version and grant conditions; do not equate software licence with universal clearance |
| MP3 |[Fraunhofer licensing page](https://www.iis.fraunhofer.de/en/ff/amm/lizenz/mp3.html) and [its program-history explanation](https://www.audioblog.iis.fraunhofer.com/mp3-software-patents-licenses) |Historical licensing program ended; do not infer a legal opinion covering every jurisdiction/implementation; LAME/FFmpeg copyright obligations remain |
| ProRes |[Apple authorized products/licensing](https://support.apple.com/en-gb/118584) |No Apple certification/authorization claim for FFmpeg prores_ks; codec/trademark/certification applicability needs legal review |
| DNxHD/DNxHR |[Avid Developer](https://developer.avid.com/) |No SDK adopted. Separate FFmpeg implementation, format/patent/trademark use and any future SDK terms; needs owner/legal review before adoption |

Pool pages state their own claimed coverage; this audit does not determine patent validity, ownership, essentiality, obligations, rates, licences required or exemptions. No unsolicited legal action is taken. Jurisdiction, free/paid distribution, app/device/service role and actual shipped configuration need counsel/owner decision.

## Options for owner evaluation (CL-2/3)

| Option | Engineering trade-offs | Evidence before recommendation |
|---|---|---|
| A own reproducible LGPL-oriented FFmpeg without x264/x265 |Need audited configure/dependency graph and reproducible source/build publication; GPU/OS H.264/HEVC alternatives vary by hardware/OS and may lack universal CPU fallback |Full feature/decoder/filter/quality/compatibility matrix, old-project recovery, low-end/no-GPU and legal review; removing two libraries alone does not prove LGPL compliance |
| B retain separate GPL build with complete obligations handled |Preserves current software quality/fallback/format behavior; requires exact component/source/notice/distribution analysis |Verified build provenance/corresponding sources/offer and packaging/EULA review; process separation alone is not approval |
| C evaluate AV1/VP9/Opus/FLAC-oriented defaults while retaining compatibility options |Potentially different speed/quality/device compatibility; current AV1 export needs NVENC, VP9 CPU slower; ecosystem patent claims still require review |Same QB fixtures/settings, VMAF/SSIM/PSNR, audio null/LUFS, colour/HDR/alpha/channel metadata, wall time/resources/power, decoder-device compatibility and capture/live latency/soak |

**Build profiles (2026-11-10):** the codec backend registry (`src/shared/codecBackends.ts`) and the build-time profiles `private` (unchanged full build, current defaults) and `public-safe` (allow-listed encoders only, enforced by `npm run ffmpeg:audit` and the packaging gate) are described in [legal/DISTRIBUTION-PROFILES.md](legal/DISTRIBUTION-PROFILES.md). The public-safe allow-list is an engineering starting point, not clearance; it changes only by owner decision after legal review. A real public-safe FFmpeg binary (20 encoders, libsvtav1 for AV1, FFV1 for internal segments, no x264/x265) was built and audited on 2026-11-10; it is internal only and not distributed.

Do not change defaults or the FFmpeg build for licensing reasons without the owner's recorded decision. Capture/Live may evaluate GPU/OS encoders with software safety fallback under CL/EG gates; no assumption of automatic platform patent coverage. Owner decides before paid distribution; commercial PLAN1.9.1 has the codec/legal gate. A benchmark recommendation requires actual measurements, not this document.

## JUCE interaction and maintenance

Current audio service statically uses JUCE9.0.5 under the recorded EULA path; [THIRD-PARTY-AUDIO.md](THIRD-PARTY-AUDIO.md) contains the earlier review. [JUCE9 EULA §2.3](https://juce.com/legal/juce-9-licence/) restricts licensing arrangements requiring specified source/distribution treatment of the framework. Have counsel review the actual separately shipped FFmpeg/ffprobe and JUCE distribution, linking/IPC and EULA terms together; this audit reaches no compatibility conclusion. Tier/revenue/branding/source-disclosure choices remain owner/legal and no agreement is accepted.

Every codec/encoder/library/FFmpeg build change updates this inventory, exact binary hashes/buildconf/component notices and tests in the same task. EN-10 SBOM includes native/vendor/model/installer/build tooling. Recheck final package rather than development node_modules alone. Outstanding legal/source questions are explicit owner follow-ups; software feature gates never override them.

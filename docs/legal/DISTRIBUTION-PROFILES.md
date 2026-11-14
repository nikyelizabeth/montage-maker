# Codec backends and distribution profiles

Status: engineering design, 2026-11-10 (task ARCH-codec-backends-and-build-profiles). Not legal advice; patent columns are engineering status from the legal review packet ([LEGAL-REVIEW-PACKET.md](LEGAL-REVIEW-PACKET.md)), never a clearance conclusion.

## Why

Owner 2026-11-09 13:50: keep every codec in the source with switches, but a switch that only hides a UI option does **not** change what is distributed — an encoder still inside the shipped `ffmpeg.exe` is still distributed. So the choice is made at two levels:

1. **Build time — distribution profile.** Decides which encoders are physically inside the shipped binaries.
2. **Run time — backend registry.** The user picks a *format* (H.264 MP4, AV1, Edit master …); the registry picks the *implementation* that is allowed in this build, exists on this OS and is really present on this machine.

Projects and presets store only the format id, never the backend, so swapping a backend never changes a project or preset.

## Profiles

| Profile | Used for | FFmpeg build | Defaults |
|---|---|---|---|
| `private` (the internal profile) | owner, tester, dev and private milestone builds | `scripts/ffmpeg/versions.json` flags unchanged (GPL, x264, x265, prores_ks …) | exactly as before this task |
| `public-safe` (the public profile) | any future public build — inactive until the owner authorises public release | same scripts, `--profile public-safe`: drops `--enable-gpl`, `--enable-libx264`, `--enable-libx265`, `--enable-libmp3lame`; adds `--disable-encoders` and one `--enable-encoder=` per allow-listed encoder | only what the allow-list contains |

The runtime profile is `MM_BUILD_PROFILE` (`public-safe`, anything else = `private`), already used by the HEVC hide flag (`exportCodecs().hevcEncode`).

**Public-safe allow-list (starting point).** "All off except royalty-free + owner-approved": AV1 (SVT-AV1, libaom), VP9/VP8 (libvpx), Opus, Vorbis, FLAC, PCM, FFV1, PNG, and pass-through utilities (raw frames, `-f null`, text subtitles). Owner-approved additions so far: on **Linux**, H.264 through the GPU (NVENC, VAAPI) and AV1 through VAAPI (owner 2026-11-10 16:21). HEVC and Edit master stay off in public-safe unless OS-provided **and** counsel confirms. Everything else (x264, x265, AAC, MP3, prores_ks, Media Foundation, VideoToolbox, Windows GPU encoders) is off pending legal review. The list changes only by an owner decision after legal review: edit `src/shared/codecBackends.ts` **and** `scripts/ffmpeg/profiles.json` (the test `test/codecBackends.test.ts` fails when they disagree).

## Enforcement

- `npm run build:ffmpeg -- --profile public-safe` builds into `artifacts/ffmpeg/public-safe/bin`, audits the result and stages it in `vendor/ffmpeg-public-safe` only when the audit passes. The default (`private`) path and output are unchanged.
- `npm run ffmpeg:audit -- --profile public-safe [--os win] <ffmpeg.exe or folder>… [--optional <path>]` lists the encoders inside each binary (`ffmpeg -encoders`, `-buildconf`) and exits 1 on any encoder off the allow-list or a forbidden configure flag (`--enable-gpl`, `--enable-nonfree`, `--enable-libx264`, `--enable-libx265`).
- Packaging per profile (`scripts/dist.mjs` + `scripts/ffmpeg/dist-profile.mjs`): with `MM_BUILD_PROFILE=public-safe`, packaging stops unless `vendor/ffmpeg-public-safe\ffmpeg.exe` and `ffprobe.exe` exist and pass the audit; electron-builder then gets a generated config that ships `vendor/ffmpeg-public-safe` as `resources/ffmpeg`, excludes the `ffmpeg-static`/`ffprobe-static` binaries (their small JS stays for the dev fallback import) and records `mmBuildProfile` in the packaged metadata. After packaging, the shipped `resources/ffmpeg` is audited again and the package is refused if an npm static FFmpeg binary is still inside (unpacked, or packed in `app.asar`, which is listed). The hardware/format-test cache key includes the profile for public-safe builds, so a public build never reuses a private build's encoder list. Private, dev and stable packaging use `package.json` unchanged.
- The profile is baked into the bundle (`electron.vite.config.ts` define `__MM_BUILD_PROFILE__`), so `resolveBuildProfile()` returns `public-safe` in a packaged public build without an env var, and an env var cannot switch it back to private.
- Per-build compliance manifest: `npm run compliance:manifest -- --profile <private|public-safe> [--ffmpeg-dir <dir>] [--out <file>]` writes `artifacts/compliance/manifest-<profile>.json`: every binary the profile ships (FFmpeg/FFprobe with sha256, version, buildconf; Electron's `ffmpeg.dll`; native exes; npm static FFmpeg in private only), each FFmpeg encoder with registry codec, licence class, patent status and distribution permission, the npm licence check (`scripts/sbom.mjs`) and evidence links. It exits 1 on any encoder or binary not approved for the profile. Verified 2026-11-10: private PASS; public-safe against today's `vendor/ffmpeg` FAIL (180 encoders off the list + `--enable-gpl/libx264/libx265`). Electron's `ffmpeg.dll` is listed with a "pending review" warning (decoder set not yet audited).
- Verified with a real public-safe binary (2026-11-10, ARCH-codec-public-safe-binary-and-estimates): SVT-AV1 1.8.0 source is the owner's manual download, pinned in `scripts/ffmpeg/versions.json` (sha256 `5be046ef…f56`; every cached source archive is checked against its pin by `test/ffmpegSourcePins.test.ts`). `npm run build:ffmpeg -- --profile public-safe` built FFmpeg 6.1.1-montage-mirage with 20 encoders; `ffmpeg:audit --profile public-safe` PASS; `compliance:manifest --profile public-safe --ffmpeg-dir vendor/ffmpeg-public-safe` PASS (Electron `ffmpeg.dll` still "pending review"). `test/publicSafeMontage.test.ts` runs against `vendor/ffmpeg-public-safe` when present: AV1 via libsvtav1, FFV1 present, no libx264/libx265, real 2-clip montages with FFV1 `.mov` segments → AV1 `.mp4` and VP9 `.webm` pass.
- Real public-safe package check (2026-11-10): `npm run dist:public-safe` (= `node scripts/dist.mjs dev --profile=public-safe`; the argument sets `MM_BUILD_PROFILE` for the bundle and electron-builder, so no env prefix is needed) packaged the Dev identity with `--publish never` and no upload. Results: source audit PASS (20 encoders), token check OK, shipped `dist-dev/win-unpacked/resources/ffmpeg` audit PASS (20 encoders), no `ffmpeg-static`/`ffprobe-static` binary unpacked or inside `app.asar` (exit 0), bundle baked `bakedBuildProfile = () => "public-safe"`. Internal check only: nothing was published.
- Verified 2026-11-10 on this PC: both shipped binaries fail public-safe (vendor FFmpeg: 185 disallowed encoders + GPL flags; ffmpeg-static: 200 + GPL flags), so a public-safe package cannot be made from today's binaries — as intended.

## Layered model

core (bundled FFmpeg encoders) → OS (Media Foundation, VideoToolbox, AudioToolbox) → hardware (NVENC, Quick Sync, AMF, VAAPI) → licensed native (future ProRes/DNx agreements) → optional external (user-installed FFmpeg) → interchange (3514g) → optional cloud (only if contractually covered). Each backend records layer, delivery (bundled / OS-provided / driver-provided / user-installed), copyright licence class of what we ship, patent status, implementation status and the profiles/OSes it is allowed in.

Resolution order: the encoder kind the user's performance settings chose (CPU, NVENC, Quick Sync, AMF) first, then the CPU path; among backends of one kind the registry rank decides (OS-provided VideoToolbox ranks first on macOS once implemented). A missing capability returns a plain reason ("H.264 isn't included in this build.", "… no encoder for it was found on this computer.").

## Per-OS capability table

`P` = allowed in private; `P+S` = private and public-safe; `-` = does not exist on that OS. "planned" backends are registered (so the table and audit are complete) but not wired into the export pipeline yet.

| Encoder | Format | Layer | Requires | Licence (shipped part) | Patent status | Status | Windows | macOS | Linux |
|---|---|---|---|---|---|---|---|---|---|
| libx264 | H.264 | core | - | GPL | pending review | implemented | P | P | P |
| h264_nvenc | H.264 | hardware | NVIDIA GPU | driver wrapper | pending review | implemented | P | - | P+S |
| h264_qsv | H.264 | hardware | Intel Quick Sync | driver wrapper | pending review | implemented | P | - | - |
| h264_amf | H.264 | hardware | AMD AMF | driver wrapper | pending review | implemented | P | - | - |
| h264_mf | H.264 | OS | Media Foundation encoder | OS wrapper | pending review | planned | P | - | - |
| h264_videotoolbox | H.264 | OS | VideoToolbox | OS wrapper | pending review | planned | - | P | - |
| h264_vaapi | H.264 | hardware | Intel/AMD VAAPI | driver wrapper | pending review | planned | - | - | P+S |
| libx265 | HEVC | core | - | GPL | restricted | implemented | P | P | P |
| hevc_nvenc | HEVC | hardware | NVIDIA HEVC NVENC | driver wrapper | restricted | implemented | P | - | P |
| hevc_mf | HEVC | OS | user's HEVC Video Extensions | OS wrapper | restricted | planned | P | - | - |
| hevc_videotoolbox | HEVC | OS | VideoToolbox | OS wrapper | restricted | planned | - | P | - |
| hevc_vaapi | HEVC | hardware | Intel/AMD VAAPI HEVC | driver wrapper | restricted | planned | - | - | P |
| libsvtav1 | AV1 | core | - | BSD | royalty-free | implemented | P+S | P+S | P+S |
| libaom-av1 | AV1 | core | - | BSD | royalty-free | implemented | P+S | P+S | P+S |
| av1_nvenc | AV1 | hardware | NVIDIA RTX 40+ | driver wrapper | royalty-free | implemented | P | - | P |
| av1_vaapi | AV1 | hardware | Intel Arc / AMD RDNA3 | driver wrapper | royalty-free | planned | - | - | P+S |
| libvpx-vp9 | VP9 | core | - | BSD | royalty-free | implemented | P+S | P+S | P+S |
| libvpx | VP8 (internal) | core | - | BSD | royalty-free | implemented | P+S | P+S | P+S |
| prores_ks | Edit master | core | - | LGPL | pending review | implemented | P | P | P |
| prores_videotoolbox | Edit master | OS | Apple Silicon | OS wrapper | pending review | planned | - | P | - |
| dnxhd | DNxHR | core | - | LGPL | pending review | planned | P | P | P |
| ffv1 | FFV1 lossless | core | - | LGPL | royalty-free | planned | P+S | P+S | P+S |
| mpeg4 | MPEG-4 (internal) | core | - | LGPL | pending review | implemented | P | P | P |
| mjpeg | Motion JPEG (internal) | core | - | LGPL | pending review | implemented | P | P | P |
| png | PNG (internal) | core | - | LGPL | royalty-free | implemented | P+S | P+S | P+S |
| jpeg2000 | JPEG 2000 (masters, image sequence / MXF) | core | - | LGPL | pending review | planned | P | P | P |
| gif | GIF (internal) | core | - | LGPL | pending review | implemented | P | P | P |
| aac | AAC | core | - | LGPL | pending review | implemented | P | P | P |
| aac_mf | AAC | OS | Media Foundation AAC | OS wrapper | pending review | implemented | P+S | - | - |
| aac_at | AAC | OS | AudioToolbox | OS wrapper | pending review | planned | - | P | - |
| libopus | Opus | core | - | BSD | royalty-free | implemented | P+S | P+S | P+S |
| libmp3lame | MP3 | core | - | LGPL | pending review | implemented | P | P | P |
| libvorbis | Vorbis (internal) | core | - | BSD | royalty-free | implemented | P+S | P+S | P+S |
| alac | Apple Lossless (internal) | core | - | LGPL | pending review | implemented | P | P | P |
| flac | FLAC | core | - | LGPL | royalty-free | implemented | P+S | P+S | P+S |
| pcm_s16le, pcm_s24le, pcm_s32le, pcm_f32le, pcm_s16be, pcm_s24be | PCM | core | - | LGPL | not applicable | implemented | P+S | P+S | P+S |
| rawvideo, wrapped_avframe, vnull, anull | raw / null (internal) | core | - | LGPL | not applicable | implemented | P+S | P+S | P+S |
| ass | text subtitles (internal) | core | - | LGPL | not applicable | implemented | P+S | P+S | P+S |

macOS and Linux columns are covered by unit tests with fake capability probes only; no Mac/Linux hardware or build exists here (real-device checks pending).

## Internal intermediates

Every internal encoder use is listed in `INTERNAL_ENCODER_USES` (`src/shared/codecBackends.ts`) with its public-profile route, and a test fails when code uses an encoder the registry does not know. Main routes for a future public build: lossless/segment intermediates `libx264` → `ffv1` (same output after the final encode), stills `mjpeg` → `png` (not wired yet). The private profile is unchanged (encoder golden test).

Rerouted in `public-safe` (2026-11-13, owner decision 02:15; `test/publicSafeCallSites.test.ts`, `test/publicSafeMainCallSites.test.ts`):
- **AAC everywhere → `aac_mf`.** Export, Convert and Split choices go through `audioEncodeArgs` (bitrate snapped to 96/128/160/192 kbps, 44.1/48 kHz, more than two channels downmixed to stereo); fixed-bitrate sites (proxies, Home previews, Convert video outputs) use `aacArgs` (48 kHz stereo). Quick presets offer 128/160/192 kbps.
- **MP3 is refused with a reason** (`MP3_NOT_IN_BUILD`) in `audioEncodeArgs` and the mix-render encoder; `audioFileFormats()` and `audioPresets()` leave it out.
- **Video proxies and Home previews → realtime `libvpx-vp9`** in the same `.mp4` (Chromium plays VP9-in-MP4; same 12-frame GOP).
- **Hardware decode-test sample → `h264_mf`** (software MFT, still H.264 because the QSV test names the `h264_qsv` decoder).
- **Split keep-format:** H.264 → `h264_mf`, AV1 → `libaom-av1` on the CPU, AAC → `aac_mf`; HEVC, Edit master, MPEG-4, Motion JPEG, MP3, AC-3/E-AC-3 and ALAC are refused with a plain reason. HDR H.264 is tone-mapped (the Windows encoder is 8-bit).
- **Precise cuts (`extract.ts`)** already use `h264_mf` + `aac_mf` in every profile.

Rerouted so far (2026-11-10): in `public-safe` only, the lossless reference/temp file (`render.ts`, written as `.mkv`) uses `ffv1 -level 3` instead of `libx264 -qp 0` (`losslessTempArgs`; real encode/decode round trip on this PC is pixel-exact). Montage segments are rerouted too (2026-11-10, ARCH-codec-public-safe-segments-and-binary): in `public-safe` every clip/transition segment, background piece, joined background, lane file and concat chunk is FFV1 (`-level 3 -slices 4`, 8-bit 4:2:0 or 10-bit with the HDR colour tags) in a **`.mov`** container (`segmentExt`), made on the CPU whatever hardware encoder the settings chose, with the cache tag `ffv1` so private and public-safe segments never mix. Why MOV, not MKV: FFmpeg cannot mux FFV1 into `.mp4`, and MKV's 1 ms timestamps duplicated 12–13 of 107 frames once a lane was overlaid on the scene's colour base (verified on this PC at 30 and 29.97 fps); MOV keeps the MP4 chain's 1/90000 track timescale and is frame-exact (`test/segmentContainer.test.ts`). The private profile keeps `.mp4` + x264 byte for byte (encoder/SDR/scene goldens). FFV1 segments are far larger than x264 ones, so the export's disk check (`estimateBytes`) sizes them at 8 bits per pixel (10 for HDR) in public-safe (`segmentBitsPerPixel`; private stays 0.12). The export estimator uses the same size (2026-11-10, ARCH-codec-public-safe-binary-and-estimates): `segmentBytesPerMpf` (`src/shared/estimate.ts`) gives 8 bits per pixel for every picture kind in public-safe (FFV1 is intra-only, so a still costs as much per frame as video), and the learned size correction is stored under `segbytes|ffv1|<encoder>`, so FFV1 sizes never change private estimates. Measured on this PC (1280×720, 30 frames): clean test pattern 0.46 bits/px, heavy temporal noise 8.41 bits/px; the estimate's high end (20 bits/px, what the disk check adds up) covers both (`test/segmentEstimatePriors.test.ts`).

Backend probe: the app reads the running FFmpeg's `-encoders` list together with the export format tests (cached with them) and passes it as `present` to `resolveBackend`; the CPU AV1 encoder is the first of the registry order that the build really contains (`pickAv1CpuEncoder`).

## Workflow categories

Export formats carry a label-only category (`workflowCategory()`): **Delivery export** (H.264, HEVC, AV1, VP9), **Edit master** (Edit master MOV; DNxHR reserved), **Lossless master** (FFV1, reserved). The backend behind each stays swappable.

## Still open (follow-up task 3495u2ca)

Wiring other planned backends (Media Foundation, lossless export), and running the compliance manifest in CI (mandatory before the first public release). Export harness per backend: `test/exportBackends.test.ts` (1 s real encode per backend present on the PC, hardware only after its H.264 test passes).

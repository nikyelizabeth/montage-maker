# Codec alternatives benchmark (1.6.10/1.6.11 research)

Task: RESEARCH-codec-alternatives-feasibility. Measured 2026-11-10 (local time; JSON stamps are UTC 2026-11-11T00:1x).
Engineering measurements only. **No legal conclusion is drawn from any number here.** See
[../legal/CODEC-ALTERNATIVES.md](../legal/CODEC-ALTERNATIVES.md) for the decision matrix.

## How to reproduce

```
npm run codec:audit                       # what the packaged build really contains
npm run codec:bench -- --set pro1080      # intermediates / masters / proxies
npm run codec:bench -- --set video1080 [--fps 60 --seconds 5]
npm run codec:bench -- --set video4k
npm run codec:bench -- --set images
npm run codec:bench -- --set audio
npm run codec:bench -- --set mf1080 --ff node_modules/ffmpeg-static/ffmpeg.exe   # Media Foundation
```

Scripts: `planning/app/checks/codec-audit.mjs`, `planning/app/checks/codec-bench.mjs`.
Raw output: `planning/reports/codec-audit.{json,md}`, `planning/reports/codec-bench-*.{json,md}`.

## Method and limits (read before using the numbers)

- **Binary:** the shipped self-built `vendor/ffmpeg/ffmpeg.exe` (`6.1.1-montage-mirage`, same sha256 as
  `dist/win-unpacked/resources/ffmpeg/ffmpeg.exe`) unless a row says otherwise.
- **Machine:** Intel i9-10900K (20 threads), NVIDIA RTX 4080, Windows 11. No Intel QSV or AMD AMF device is
  active, so `*_qsv` / `*_amf` fail here ("untested", not "broken").
- **Source:** synthetic `testsrc2` + temporal noise (`noise=alls=6:allf=t`), stored as an FFV1 reference
  (4:4:4 10-bit for pro/images, 4:2:0 10-bit for delivery). Heavy grain is a stress case: it makes every
  codec spend far more bits than on real footage. Use the numbers for **relative** comparison only.
- **Durations** are 2–10 s, not the 2–5 min the task asked for (each Bash call is capped at 10 min and every
  row also runs a decode pass and a quality pass). Long-form runs are a follow-up item.
- **Encode fps is a lower bound for fast encoders:** every encode decodes the FFV1 reference first
  (~70 fps at 1080p, ~18 fps at 4K), so NVENC/MF rows (~70–80 fps at 1080p) are capped by the reference decode.
- **Quality:** SSIM/PSNR of the **Y plane** against the reference, frame-index aligned. The "All/avg" columns
  in the raw files also count the intended 4:4:4 → 4:2:x chroma reduction. For RGB outputs (CineForm RGB,
  PNG/TIFF/EXR/DPX) the score includes the YUV→RGB→YUV round trip, so a lossless RGB file does not reach `inf`.
- **Not quiet-PC:** other lanes may have been building during the runs. Within-run comparisons are fair;
  absolute fps can move ±15%.
- **Not tested this session:** importing the files into DaVinci Resolve, Adobe Media Encoder, HandBrake
  (all installed here) and Premiere (not installed); Chromium/`<video>` playback of each file; long GOP 2–5 min
  runs; Vulkan Video; NVIDIA Video Codec SDK direct; OpenH264 (not in any shipped binary).

## 1. Intermediates, masters, proxies — 1080p30, 6 s (`pro1080`)

| Encoder | Encode fps | Mbit/s | SSIM Y | PSNR Y dB | Decode fps | Notes |
|---|---|---|---|---|---|---|
| Edit master (prores_ks HQ 422 10-bit) — current | 20.1 | 232.5 | 0.977 | 44.1 | 440 | slowest encoder in the set |
| DNxHR SQ 8-bit 422 | 41.0 | 145.5 | 0.940 | 41.1 | 638 | |
| DNxHR HQ 8-bit 422 | 41.0 | 220.2 | 0.977 | 45.1 | 640 | ProRes-HQ-level quality at 2x encode speed |
| DNxHR HQX 10-bit 422 | 33.1 | 220.2 | 0.973 | 44.7 | 406 | 10-bit |
| DNxHR 444 10-bit | 29.6 | 440.4 | 0.992 | 50.1 | 325 | |
| DNxHR HQ 8-bit in MXF OP1a | 40.7 | 220.5 | 0.977 | 45.1 | 557 | MXF muxing works |
| CineForm cfhd film3 422 10-bit | 40.8 | 546.3 | 0.999 | 56.9 | **53** | near-lossless, big, slow FFmpeg decode |
| CineForm cfhd high 422 10-bit | 41.9 | 265.4 | 0.981 | 46.1 | **64** | |
| CineForm cfhd film3 RGB 12-bit | 36.8 | 802.9 | 0.961* | 42.4* | **31** | *RGB round trip in metric |
| CineForm cfhd film3 RGBA 12-bit (alpha) | 33.0 | 821.1 | 0.961* | 42.4* | **30** | alpha encodes fine |
| FFV1 v3 422 10-bit, 16 slices, CRC (lossless) | 32.4 | 574.7 | 1.000 | inf | 71 | lossless, per-slice CRC |
| UT Video 422 8-bit (lossless) | 43.9 | 526.9 | 1.000 | inf | 629 | lossless and fast to decode |
| MJPEG q2 (proxy) | 44.7 | 132.2 | 0.947 | 41.8 | 118 | |
| x264 all-intra 422 10-bit in **MOV** | 25.8 | 220.0 | **0.151** | **5.7** | — | **BROKEN:** MOV muxer tags it `ai13` (AVC-Intra); our own decoder misdecodes it |
| x264 all-intra 422 10-bit in MKV | 26.4 | 220.0 | 0.986 | 46.9 | 146 | fine in MKV |
| x264 all-intra 420 8-bit in MP4 (proxy) | 31.8 | 192.4 | 0.986 | 46.8 | 218 | |

Findings:
- **DNxHR HQ/HQX encodes ~2x faster than prores_ks HQ at the same quality and size** in the shipped binary.
- **CineForm (cfhd) encodes fast and well, but FFmpeg 6.1.1's cfhd decoder runs at only 30–64 fps at 1080p**
  on this CPU. That is too slow for a 1080p60 preview/proxy path or 4K. Resolve/Premiere/GoPro decoders were
  not measured.
- **UT Video** is the best lossless proxy/cache candidate on speed (629 fps decode); FFV1 is the better
  archive candidate (CRC, wider support in archives) but decodes ~9x slower.
- **Do not write x264 4:2:2 10-bit all-intra into MOV** without forcing the tag: it produced garbage on decode.
  Any future "H.264 intra" profile needs an interop test.

## 2. Delivery — 1080p30, 10 s (`video1080`)

| Encoder | Encode fps | x realtime | Mbit/s | SSIM Y | PSNR Y dB | Decode fps |
|---|---|---|---|---|---|---|
| H.264 libx264 crf18 medium | 25.0 | 0.83 | 89.1 | 0.930 | 40.3 | 330 |
| H.264 h264_nvenc p5 cq19 | 74.4 | 2.48 | 16.4 | 0.871 | 38.1 | 547 |
| H.264 h264_qsv / h264_amf | fail (no device) | | | | | |
| HEVC libx265 crf20 medium | 21.5 | 0.72 | 19.2 | 0.871 | 38.0 | 288 |
| HEVC hevc_nvenc p5 cq21 | 77.7 | 2.59 | 9.9 | 0.868 | 37.8 | 564 |
| AV1 av1_nvenc p5 cq28 | 80.4 | 2.68 | 9.7 | 0.868 | 38.1 | **69** |
| AV1 libaom-av1 crf30 cpu-used 8 | 21.9 | 0.73 | 9.4 | 0.865 | 37.8 | **96** |
| VP9 libvpx-vp9 crf31 realtime cpu 8 | 54.2 | 1.81 | 16.5 | 0.869 | 37.9 | 339 |
| VP9 libvpx-vp9 crf31 good cpu 4 | 18.3 | 0.61 | 9.4 | 0.867 | 37.9 | 372 |

1080p60, 5 s: same ranking. x264 33.2 fps (0.55x), h264_nvenc 74.8 fps / 41.7 Mbit/s, hevc_nvenc 71.2 fps /
16.7 Mbit/s, av1_nvenc 71.8 fps / 19.6 Mbit/s (decode 50 fps), libaom 18.6 fps, VP9 realtime 59.3 fps /
32.9 Mbit/s, VP9 good 17.5 fps / 18.5 Mbit/s.

## 3. Delivery — 4K30, 4 s (`video4k`)

| Encoder | Encode fps | Mbit/s | PSNR Y dB | Decode fps |
|---|---|---|---|---|
| H.264 libx264 crf18 medium | 6.4 | 350.6 | 40.3 | 78 |
| H.264 h264_nvenc | 18.7 | 96.1 | 38.5 | 81 |
| HEVC libx265 crf20 medium | 5.1 | 73.3 | 38.0 | 63 |
| HEVC hevc_nvenc | 13.9 | 21.5 | 36.9 | 115 |
| AV1 av1_nvenc | 14.6 | 33.0 | 38.0 | **12** |
| AV1 libaom-av1 cpu-used 8 | 6.2 | 38.1 | 37.8 | **25** |
| VP9 libvpx-vp9 realtime | 15.1 | 62.5 | 37.9 | 124 |

(4K encode fps are capped by the 4K FFV1 reference decode, ~18 fps.)

Finding: **the shipped FFmpeg has no `libdav1d`; AV1 is decoded by libaom at 12 fps (4K) / 50–96 fps (1080p).**
If Mirage ever promotes AV1 as a royalty-free delivery or interchange format, users who re-import those files
get unusable 4K preview unless dav1d (BSD-2) is added to the build or hardware AV1 decode is used. This is a
build-config follow-up, not a licensing blocker.

## 4. Windows Media Foundation encoders (`mf1080`, gyan `ffmpeg-static` 6.1.1 — the only shipped binary with `--enable-mediafoundation`)

| Encoder | Encode fps | Mbit/s | SSIM Y | PSNR Y dB |
|---|---|---|---|---|
| h264_mf quality 80 | 74.0 | 75.0 | 0.917 | 39.9 |
| h264_mf hw_encoding=1 quality 80 | 72.1 | 47.6 | 0.891 | 39.0 |
| h264_mf cbr 16M | 73.9 | 16.1 | 0.869 | 38.0 |
| hevc_mf hw_encoding=1 | 70.9 | 43.9 | 0.903 | 39.4 |
| hevc_mf software | **fail** (no software HEVC MFT on this PC) | | | |
| libx264 crf18 (same binary) | 28.5 | 89.1 | 0.930 | 40.3 |

Findings:
- `h264_mf` works through FFmpeg with no native adapter. At 16 Mbit/s CBR its quality matches h264_nvenc cq19
  at the same rate. Which MFT Windows picked (NVIDIA or Microsoft software) was **not** verified: both runs
  hit ~74 fps, which suggests the GPU MFT was chosen even without `hw_encoding`.
- `hevc_mf` only works through a hardware MFT here; the Microsoft software HEVC encoder (HEVC Video
  Extensions) is not available on this PC. Availability differs per Windows edition and installed extensions,
  so a MF path must always detect and fall back.
- Using MF needs `--enable-mediafoundation` in our self-built FFmpeg (it is off today: `--disable-autodetect`
  with no MF flag).

## 5. Image sequences, 1080p, 2 s (`images`)

| Format | Encode fps | MB per frame | Decode fps |
|---|---|---|---|
| PNG 16-bit RGB | 10.9 | 7.7 | 114 |
| PNG 8-bit RGBA | 13.8 | 3.5 | 194 |
| TIFF 16-bit RGB deflate | 12.1 | 7.6 | 97 |
| OpenEXR half, zip1 | 13.8 | 8.2 | 109 |
| DPX 10-bit | 33.1 | 8.3 | 141 |

All five encode and decode in the shipped binary. Single-threaded PNG/TIFF/EXR encode (11–14 fps) means a
3-minute 1080p30 sequence takes ~7 min. Multilayer EXR is not available through FFmpeg.

## 6. Audio, 60 s 48 kHz stereo (`audio`)

| Encoder | Encode ms | kbps (actual) |
|---|---|---|
| AAC (FFmpeg native) 320k | 4265 | 232 |
| Opus libopus 192k | 627 | 149 |
| FLAC level 5 | 215 | 760 |
| MP3 libmp3lame 320k | 601 | 320 |
| AC-3 640k | 251 | 640 |
| WAV PCM 24-bit | 153 | 2304 |
| Opus in MP4 | 627 | 149 |

Opus-in-MP4 muxes fine; **playback compatibility (Films & TV, browsers, phones, social platforms) was not
tested** and the owner re-scope says it must never be presented as a normal MP4.
3514ec update: Opus-, MP3- and FLAC-in-MP4 open, play and decode in VLC 3 and in Electron 45.2.3 / Chromium 156
(`<audio>` + `decodeAudioData`); see §8. Films & TV, phones and social platforms are still untested.

## 7. Long-form runs, 120 s, quiet PC (3514ec, measured 2026-11-11)

Task: RESEARCH-codec-alternatives-sources-and-interop CP4. **Quiet-mode note:** `planning/QUIET` was present
(left over from the DAW-ASIO2b run), lane B idle since 02:27 and lane C idle since 02:04 (their `LANE-*-IDLE`
stamps), no build or test ran in lane A during the runs. GPU load from other desktop apps was not checked.
The task asks for 2–5 min; 120 s was used so each run fits the 10-minute command limit.

Method change: `--direct` encodes straight from the live `lavfi` source (an FFV1 reference file would be
9 GB at 1080p and ~35 GB at 4K), so **no SSIM/PSNR** in this section (quality is in §1–3). The "source only"
row is what generating `testsrc2 + noise` costs alone; every encode row includes that cost. 4K masters use
`--sink null` (encoder speed only, no file, no decode row).

```
npm run codec:bench -- --set pro1080 --direct --seconds 120 --only "DNxHR HQX|FFV1" --tag masters
npm run codec:bench -- --set video1080 --direct --seconds 120 --only "libx264 crf18|h264_nvenc|av1_nvenc" --tag delivery
npm run codec:bench -- --set pro1080 --size 3840x2160 --direct --sink null --seconds 120 --only "DNxHR HQX" --tag masters-dnxhr
npm run codec:bench -- --set pro1080 --size 3840x2160 --direct --sink null --seconds 120 --only "FFV1" --tag masters-ffv1
npm run codec:bench -- --set video4k --direct --seconds 120 --only "h264_nvenc|av1_nvenc" --tag delivery-nvenc
npm run codec:bench -- --set video4k --direct --seconds 120 --only "libx264 crf18" --tag delivery-x264
```

| Row | Size | Encode fps | x realtime | Mbit/s | File (120 s) | Decode fps |
|---|---|---|---|---|---|---|
| source only (4:4:4 10-bit, pro sets) | 1080p30 | 331 | 11.0 | — | — | — |
| DNxHR HQX 10-bit 422 (master) | 1080p30 | **87.2** | 2.91 | 220 | 3.3 GB | 735 |
| FFV1 v3 422 10-bit (archive master) | 1080p30 | **55.2** | 1.84 | 575 | 8.6 GB | 80 |
| source only (4:2:0 10-bit, delivery sets) | 1080p30 | 688 | 22.9 | — | — | — |
| H.264 libx264 crf18 medium | 1080p30 | 39.2 | 1.31 | 89.6 | 1.3 GB | 419 |
| H.264 h264_nvenc p5 cq19 | 1080p30 | **319** | 10.6 | 16.0 | 240 MB | 697 |
| AV1 av1_nvenc p5 cq28 | 1080p30 | **353** | 11.8 | 10.2 | 154 MB | 71 |
| source only (4:4:4 10-bit) | 4K30 | 80 | 2.67 | — | — | — |
| DNxHR HQX 10-bit 422, null sink | 4K30 | 22.9 | 0.76 | — | (~13 GB est.) | — |
| FFV1 v3 422 10-bit, null sink | 4K30 | 14.3 | 0.48 | — | (~35 GB est.) | — |
| source only (4:2:0 10-bit) | 4K30 | 109 | 3.64 | — | — | — |
| H.264 libx264 crf18 medium | 4K30 | 9.6 | 0.32 | 348 | 5.2 GB | 108 |
| H.264 h264_nvenc p5 cq19 | 4K30 | 76.9 | 2.56 | 94.9 | 1.4 GB | 127 |
| AV1 av1_nvenc p5 cq28 | 4K30 | 77.3 | 2.58 | 30.1 | 451 MB | **23.8** |

Findings:
- **The short runs in §1–3 understate fast encoders.** There every encoder reads the FFV1 reference, and
  FFV1 decodes at only 61–80 fps at 1080p. In long-form direct mode DNxHR HQX runs at 87 fps (§1: 24.5),
  h264_nvenc at 319 fps (§2 short: 52) and av1_nvenc at 353 fps. The ratios between slow encoders (libx264,
  FFV1) still hold.
- At 4K the synthetic source alone (80 fps for 4:4:4 10-bit) uses a large share of the budget, so the 4K
  master numbers are lower bounds. Even so DNxHR HQX at 4K30 is 0.76x realtime and FFV1 0.48x. A 3-minute 4K
  edit master takes about 4 min (DNxHR) or 6 min (FFV1) on this 10-core CPU.
- 4K delivery: NVENC H.264 and AV1 are both ~2.6x realtime (source-bound). libx264 medium crf18 is 0.32x,
  so a 3-minute 4K export takes ~9.5 min.
- **AV1 decode is the bottleneck, as in 3514e.** The shipped FFmpeg decodes 4K AV1 at 23.8 fps (below
  realtime) because it has only libaom. Re-importing or previewing AV1 at 4K needs dav1d (lane B FFmpeg
  build) or Chromium (which uses dav1d; §8 shows AV1 plays there).
- Item 39 (audio-engine headroom while previewing long-GOP H.264 vs a UT Video / DNxHR proxy) was **not
  measured**. It needs an in-app preview scenario with RT metrics. Moved to follow-up 3514ec2.

## 8. Interoperability: VLC, Chromium (Electron), editors (3514ec, measured 2026-11-11)

```
npm run codec:bench -- --set pro1080 --seconds 2 --keep <dir>
npm run codec:bench -- --set video1080 --seconds 2 --only "libx264|h264_nvenc|libx265|av1_nvenc|libaom|realtime cpu-used 8" --keep <dir>
npm run codec:bench -- --set images --seconds 1 --keep <dir>
npm run codec:interop -- --dir <dir> --make-extra --tag electron45-proprietary
```

Script: `planning/app/checks/codec-interop.mjs`. Raw table: `planning/reports/codec-interop-electron45-proprietary.md`.
`--make-extra` adds clips with 50% alpha everywhere, BT.709-tagged masters and the audio-container matrix.
Tools: VLC 3 (`C:\Program Files\VideoLAN\VLC`, dummy interface, software decode, scene-filter snapshot),
Electron 45.2.3 / Chromium 156.0.8078.80 from `node_modules` (isolated temp profile, hidden window,
`<video>`/`<audio>`/`<img>` + canvas read-back + `decodeAudioData`), and the shipped ffprobe.

**Colour method:** first frame area-averaged to 64x36 and compared with FFmpeg's decode using the BT.709 and
the BT.601 matrix. Calibration: Chromium on a BT.709-tagged H.264 file is 6.3 from the 709 decode and 13.5
from the 601 decode, so ~6 is the method's floor and the closer matrix is what counts. VLC's numbers are its
**snapshot** conversion, which used BT.601 for every YUV file including BT.709-tagged ones. That says
nothing reliable about what VLC shows on screen.

| Output | VLC 3 | Chromium (Electron 45) | Notes |
|---|---|---|---|
| H.264 MP4 (libx264, nvenc, 8-bit 4:2:0) | plays | plays, BT.709 | current delivery |
| HEVC MP4 (`hvc1`) | plays | **plays**, BT.709 | Chromium uses the platform HEVC decoder on this PC; not guaranteed on PCs without HEVC support |
| AV1 MP4 (av1_nvenc, libaom) | plays (dav1d) | plays, BT.709 | |
| VP9 WebM | plays | plays, BT.709 | |
| H.264 4:2:2 10-bit intra, MKV | plays | plays, BT.709 | |
| H.264 4:2:2 10-bit intra, MOV (`ai13` tag) | plays, no snapshot | "plays" but the drawn frame is empty (alpha 0) | broken file: also 5.7 dB PSNR in §1. Never ship this combination |
| ProRes HQ / 4444 MOV (current Edit master) | plays | **no** (DEMUXER_ERROR_NO_SUPPORTED_STREAMS) | |
| DNxHR SQ/HQ/HQX/444 MOV | plays | **no** | |
| DNxHR HQ MXF OP1a | plays | **no** (open context failed) | |
| CineForm 422 / RGB / RGBA MOV | plays (no snapshot for RGB/RGBA) | **no** | |
| FFV1 MKV | plays | **no** | |
| UT Video MKV | plays | **no** | |
| MJPEG MOV | plays | **no** | |
| QuickTime Animation (qtrle ARGB) MOV | plays | **no** | |
| PNG 8/16-bit, PNG RGBA | opens | plays (`<img>`), alpha kept (128) | |
| TIFF 16-bit | opens, no snapshot | **no** (`<img>` decode failed) | |
| OpenEXR half (RGB, RGBA) | **no** ("Unidentified codec") | **no** | |
| DPX 10-bit | **no** ("Unidentified codec") | **no** | |
| AAC M4A | plays | plays + decodeAudioData | |
| MP3, MP3-in-MP4 | plays | plays + decodeAudioData | |
| Opus (.opus, WebM, **MP4**) | plays | plays + decodeAudioData | item 26 |
| FLAC, FLAC-in-MP4 | plays | plays + decodeAudioData | |
| PCM 24-bit WAV, PCM in MOV | plays | plays + decodeAudioData | |
| AC-3 | plays (S/PDIF passthrough module) | **no** (open context failed; decodeAudioData fails) | |

Alpha: Chromium keeps alpha for PNG RGBA (128) and **VP9 yuva420p WebM (129)**. That is the app's alpha
preview proxy, so the alpha path is confirmed. FFmpeg's own native VP9 decoder drops the VP9 alpha (255,
`yuv420p`). The alpha VP9 clip is drawn with the **BT.601** matrix in Chromium (6.8 vs 13.8 for 709),
while every opaque HD file is drawn as BT.709. Alpha-proxy previews may show a small colour shift against
opaque clips. Checked against the export in §8b (3514ec2): the alpha proxy is correct; the untagged SDR export is the one that shifts. CineForm RGBA, ProRes 4444,
UT Video RGBA and qtrle keep alpha in FFmpeg (129). VLC's snapshot does not keep alpha.

**What this means for the app (renderer playback paths, Grep of src/renderer):**
- The editor preview never decodes originals that need a proxy. It plays x264 `.mp4` proxies, AAC `.m4a`
  audio proxies and VP9 alpha `.webm`, so DNxHR/CineForm/FFV1 sources preview through proxies as today.
- These play the **original** file in Chromium: the Media Player (only reuses an *existing* proxy on
  error), Compare, the Split view's first attempt (makes a proxy on error), hover previews without a proxy,
  the thumbnail picker, the preview **music channel** (no fallback), and the sample browser / slices. So a
  DNxHR, CineForm, FFV1, UT Video, MXF or AC-3 *export* opened in the Player fails unless a proxy already
  exists. A switch of the Edit master from ProRes to DNxHR changes nothing here: neither plays.

**Editors:**

| Tool | Result |
|---|---|
| VLC 3 | automated, table above |
| DaVinci Resolve (free) | **could not automate**: external scripting (`fuscript`) needs Resolve Studio or a running Resolve with the in-app console; GUI-only import in an unattended session |
| Adobe Media Encoder 2024 | **could not automate**: GUI app; its web service (`AMEWebService.exe`) is not documented for local import tests and starting it changes the user's Adobe session |
| HandBrake | **could not automate**: only the GUI (`HandBrake.exe`) is installed, no `HandBrakeCLI`. HandBrake decodes through FFmpeg's libavcodec, so it should open what FFmpeg opens, but this is not tested |
| Premiere Pro | not installed |

## 8b. Alpha proxy vs export colour (3514ec2 CP4, measured 2026-11-11)

```
npm run codec:interop -- --alpha-matrix --dir <dir> [--bg 0xc08040 --tag alpha-matrix-bg-c08040]
```

Script: `planning/app/checks/codec-interop-alpha.mjs`. Raw: `planning/reports/codec-interop-alpha-matrix.md` and
`codec-interop-alpha-matrix-bg-c08040.md`. Source: a 1280x720 testsrc2 frame with 50% alpha, lossless RGBA (qtrle).
Proxy: the exact `proxies.ts make()` alpha args. Preview: Chromium canvas filled with the background, then the proxy
`<video>` drawn over it. Export: FFmpeg `overlay=format=rgb` (as `overlays.ts`), then `format=yuv420p` + libx264,
untagged (as SDR exports are today). Truth: the same RGB overlay before any YUV step. Metric: 64x36 area average,
mean abs RGB diff 0-255 against the truth (floor ~0.5, see the 709-tagged row). Electron 45.2.3 / Chromium 156.

| Compared (background 0x4060a0 / 0xc08040) | Mean diff (max) |
|---|---|
| Preview: app alpha proxy over background vs truth | **0.99 (7) / 0.98 (7)** |
| Export as shipped (untagged x264) shown in Chromium vs truth | **7.56 (21) / 7.54 (22)** |
| **Preview vs export, same frame, both in Chromium** | **8.09 (21) / 8.08 (22)** |
| Export decoded by FFmpeg with BT.601 / BT.709 vs truth | 4.94 / 10.12 — 4.74 / 10.26 (max 58-62 at 4:2:0 colour edges) |
| Candidate: alpha proxy converted + tagged BT.709, preview vs truth | 2.11 (9) / 1.79 (9) |
| Reference: export converted + tagged BT.709 shown in Chromium vs truth | **0.51 (4) / 0.41 (3)** |
| App opaque x264 proxy of an RGB source vs truth | **8.36 (40) / 8.36 (40)** |

**Finding:** the alpha proxy is *not* the problem. swscale converts RGB→YUV with BT.601 and Chromium draws untagged
VP9-alpha with BT.601, so they cancel (0.99). Chromium draws untagged **H.264** as BT.709, so the untagged SDR export
of an RGB composite, and the opaque x264 proxy of an RGB source, are shifted by ~8 on average and up to 21-40 per
channel on saturated colours: visible side by side. Preview and export of the same alpha composite differ by ~8.
Tagging the alpha proxy BT.709 does not fix it (9.11 vs the export). The fix is to convert with the BT.709 matrix and
tag BT.709 for SDR exports and x264 proxies that pass through RGB: proposed as
`planning/replan/proposed-tasks/FIX-sdr-colour-matrix-rgb-sources.md` (not changed here).
Not measured: BT.709-tagged YUV camera sources through the export graph (FFmpeg may keep their matrix), and other
players on untagged exports.

## 8c. Item 39: audio-engine headroom while previewing (3514ec2 CP3, measured 2026-11-11, **NOT quiet**)

```
npm run codec:interop -- --headroom --seconds 60 --tag headroom-60s-notquiet
```

Script: `planning/app/checks/codec-headroom.mjs`. Raw: `planning/reports/codec-headroom-60s-notquiet.{md,json}`.
Isolated app (`lib/fresh.mjs`, `MONTAGE_USER_DATA` under `%TEMP%\mm-h1`, `MM_TEST_HOOKS=1`), audio engine on the
**realtime null clock** (`audio.debugNull(2, { realtime: true })`, as combined-e2e-journey step 11), transport playing
60 s; counters from the engine's play/stop replies, xruns from transport reports. i9-10900K, 20 threads.

| Case (60 s each) | Played s | callbackOverruns | lateCommands | missingFrames | xruns | cpuPeak (of budget) | rAF gaps > 50 ms | worst rAF gap | `<video>` frames / dropped |
|---|---|---|---|---|---|---|---|---|---|
| none (baseline) | 59.98 | 0 | 0 | 0 | 0 | 0.0047 | 0 / 14909 | 5 ms | - |
| H.264 720p proxy (exact `proxies.ts` args) looping in a `<video>` in the app window | 60.01 | 0 | 0 | 0 | 0 | 0.0023 | 1 / 14897 | 75 ms | 1868 / 2 |
| UT Video 720p decoded by FFmpeg at realtime next to the app | 59.96 | 0 | 0 | 0 | 0 | 0.0009 | 0 / 14901 | 10 ms | - |
| DNxHR SQ 720p decoded by FFmpeg at realtime next to the app | 60.02 | 0 | 0 | 0 | 0 | 0.0005 | 0 / 14906 | 10 ms | - |

**Read with these limits:**
- **Not quiet**: lanes B and C were running agents (AGENT-LOCK-B/-C present); `planning/QUIET` was not created
  because the agent cannot move it away afterwards and a stale QUIET stalls both lanes. Indicative, not a soak result.
- The engine graph was **empty** (no song tracks loaded) and the clock was the null clock, not the Scarlett Solo:
  cpuPeak ≤ 0.5% of the budget says decode work did not steal the RT thread's time on a 20-thread CPU, not how much
  headroom a loaded mix has.
- UT Video and DNxHR **cannot be preview proxies in today's renderer** (Chromium plays neither, §8). Their rows show the
  cost of an FFmpeg decode beside the engine, i.e. what a frame-server preview would add; that path does not exist.
- To finish item 39: the same check with a real song loaded, on the Scarlett Solo 3rd gen in QUIET mode (hw.ps1).

### 8c-2. With a loaded song (3514ec3 CP3, measured 2026-11-11, **NOT quiet, null clock**)

```
npm run codec:interop -- --headroom --seconds 60 --song 8  --tag headroom-song8-60s-notquiet
npm run codec:interop -- --headroom --seconds 60 --song 32 --tag headroom-song32-60s-notquiet
```

`--song <n>` makes n stereo 48 kHz 16-bit WAV stems (moving tone + noise, 70 s) in `%TEMP%\mm-codec-headroom`, one audio
track each with EQ + compressor and a reverb on every other track, and loads them through
`window.api.audio.playback.sync(section, refs)` — the same call the Music Studio makes — before every case (reply: all stems
`loaded`, 0 missing, 0 failed, in every case of both runs). Raw: `planning/reports/codec-headroom-song{8,32}-60s-notquiet.{md,json}`.

| Song | Case (60 s each) | Played s | callbackOverruns | lateCommands | missingFrames | xruns | cpuPeak (of budget) | rAF gaps > 50 ms | worst rAF gap | `<video>` frames / dropped |
|---|---|---|---|---|---|---|---|---|---|---|
| 8 tracks | none | 59.97 | 0 | 0 | 0 | 0 | 0.0099 | 0 / 14817 | 13 ms | - |
| 8 tracks | H.264 720p proxy in a `<video>` | 59.98 | 0 | 0 | 0 | 0 | 0.0060 | 1 / 14898 | 67 ms | 1868 / 1 |
| 8 tracks | UT Video 720p FFmpeg decode | 60.03 | 0 | 0 | 0 | 0 | 0.0043 | 0 / 14903 | 8 ms | - |
| 8 tracks | DNxHR SQ 720p FFmpeg decode | 59.97 | 0 | 0 | 0 | 0 | 0.0042 | 0 / 14906 | 9 ms | - |
| 32 tracks | none | 60.02 | 0 | 0 | 0 | 0 | 0.0167 | 0 / 14908 | 5 ms | - |
| 32 tracks | H.264 720p proxy in a `<video>` | 60.02 | 0 | 0 | 0 | 0 | 0.0697 | 1 / 14893 | 79 ms | 1868 / 2 |
| 32 tracks | UT Video 720p FFmpeg decode | 60.00 | 0 | 0 | 0 | 0 | 0.0136 | 0 / 14905 | 6 ms | - |
| 32 tracks | DNxHR SQ 720p FFmpeg decode | 59.98 | 0 | 0 | 0 | 0 | 0.0688 | 0 / 14905 | 6 ms | - |

Reading (indicative): with a real 8- or 32-track mix streaming from disk, no case lost a block (0 overruns, 0 late commands,
0 missing frames, 0 xruns). The worst callback peak was 7% of the block budget (32 tracks with an H.264 preview or a DNxHR
decode beside it); peaks are single worst callbacks, so they move with scheduler noise on a busy PC and do not rank the
decoders. The renderer had one rAF gap > 50 ms per H.264 run (the `<video>` start), as in 8c.

### 8c-3. Same songs on the Scarlett Solo 3rd gen (3514ec3b, measured 2026-11-11, **real device, NOT quiet**)

```
powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codec-headroom.mjs --seconds 60 --song 8  --real-device Focusrite --tag headroom-song8-60s-scarlett-notquiet
powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codec-headroom.mjs --seconds 60 --song 32 --real-device Focusrite --tag headroom-song32-60s-scarlett-notquiet
```

Device (read-only `hw.ps1 devices`, 2026-11-11 04:55 PT): "Scarlett Solo USB", `USB\VID_1235&PID_8211` (PID 0x8211 =
Scarlett Solo **3rd gen**), Focusrite USB driver **4.65.5.658** (driver date 2020-06-01); output endpoint
"Speakers (Focusrite Usb Audio)", opened **WASAPI shared, 48 kHz, 512-frame request** through `audio.devices` + `audio.open`.
No device, driver or firmware setting was changed (shared mode uses the device's current Windows format). Both runs held
`planning/HW-LOCK` via hw.ps1 (the first waited for lane B's harness check to release it). Meta: `quiet: false`,
`clock: real device "Focusrite" (wasapi-shared, 512 frames)`, i9-10900K, 20 threads. All stems `loaded` in every case.
Raw: `planning/reports/codec-headroom-song{8,32}-60s-scarlett-notquiet.{md,json}`.

| Song | Case (60 s each) | Played s | callbackOverruns | lateCommands | missingFrames | xruns | cpuPeak (of budget) | rAF gaps > 50 ms | worst rAF gap | `<video>` frames / dropped |
|---|---|---|---|---|---|---|---|---|---|---|
| 8 tracks | none | 60.00 | 0 | 0 | 0 | 0 | 0.0090 | 0 / 14904 | 5 ms | - |
| 8 tracks | H.264 720p proxy in a `<video>` | 60.01 | 0 | 0 | 0 | 0 | 0.0037 | 1 / 14893 | 71 ms | 1867 / 0 |
| 8 tracks | UT Video 720p FFmpeg decode | 59.98 | 0 | 0 | 0 | 0 | 0.0072 | 0 / 14908 | 5 ms | - |
| 8 tracks | DNxHR SQ 720p FFmpeg decode | 60.03 | 0 | 0 | 0 | 0 | 0.0136 | 0 / 14845 | 13 ms | - |
| 32 tracks | none | 60.02 | 0 | 0 | 0 | 0 | 0 (see note) | 0 / 14906 | 6 ms | - |
| 32 tracks | H.264 720p proxy in a `<video>` | 59.98 | 0 | 0 | 0 | 0 | 0.0149 | 1 / 14897 | 67 ms | 1868 / 1 |
| 32 tracks | UT Video 720p FFmpeg decode | 59.97 | 0 | 0 | 0 | 0 | 0.0184 | 0 / 14906 | 5 ms | - |
| 32 tracks | DNxHR SQ 720p FFmpeg decode | 60.04 | 0 | 0 | 0 | 0 | 0.0217 | 0 / 14906 | 10 ms | - |

Reading (indicative, real device): on the real Scarlett clock the result matches the null clock — no block lost in any case
(0 overruns, 0 late commands, 0 missing frames, 0 device xruns), ~6646 device callbacks per 60 s, worst callback peak 2.2% of
the budget (32 tracks + DNxHR decode). One rAF gap > 50 ms per H.264 run (the `<video>` start), as before. Note: the
32-track "none" row reports cpuPeak 0 in the stop reply although 6646 blocks of a 32-track mix ran; the cause was not
investigated (likely how the peak is sampled/reset, not a zero-cost callback) — treat that cell as "not measured". Lane B was running
harness checks during these runs, so this is **NOT a quiet result** and does not rank the decoders.

Still open for item 39: the same two commands with `planning/QUIET` present (tags `...-scarlett-quiet`). This agent session
can now run `hw.ps1 check` and `hw.ps1 devices`, but `mv`, `git mv` and `Move-Item` are all refused, so it cannot move
`planning/QUIET` to `planning/_to_delete/` afterwards and therefore must not create it (manager rule). The runner/manager
(or a session allowed to move files) creates QUIET, waits for `planning/LANE-B-IDLE`, runs the two commands with tag
`headroom-song{8,32}-60s-scarlett-quiet`, and moves QUIET away.

## 9. Chromium without proprietary codecs (Electron's no-proprietary `ffmpeg.dll`)

**Not tested (blocked, again in 3514ec2 on 2026-11-11: no fetch tool, `curl` refused).** The no-proprietary
`ffmpeg-v45.2.3-win32-x64.zip` is not in the local Electron cache (`%LOCALAPPDATA%\electron\Cache` has no ffmpeg zip)
and neither session had web access. Needs a session with web access, or the owner placing the zip in `%TEMP%`. Installing it
needs a download from the Electron GitHub releases (not the npm registry). The test is ready to run:
put that `ffmpeg.dll` into an isolated copy of `node_modules/electron/dist` and run
`npm run codec:interop -- --dir <dir> --no-vlc --electron <copy>\electron.exe --tag electron45-noprop`.

Expected effect (**unverified prediction**, from what Chromium-branded FFmpeg builds normally include):
the MP4/MOV demuxer and the H.264/AAC decoders go away. Every x264 `.mp4` preview proxy, every `.m4a` audio
proxy (preview clip audio), the alternate-audio-track `.m4a`, Hub recent-card previews, and H.264/HEVC/AAC originals in the
Player would stop playing. WebM (VP9/AV1/Opus), MP3, FLAC, WAV and Ogg would keep working. Waveform peaks
and subtitles are computed in main by FFmpeg and would not be affected. A no-proprietary build therefore
needs WebM proxies (VP9 or AV1 + Opus) first.

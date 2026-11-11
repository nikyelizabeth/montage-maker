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

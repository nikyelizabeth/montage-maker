## STATE (updated 2026-11-12 by Claude)
Last commit: (this commit) CODEC-os-encoders cp2a: OS encoder probe + extract.ts precise cut via MF (no libx264)
Done: cp1 (src/shared/osEncoders.ts routing, arg builders, mf kind; test/osEncoders.test.ts); cp2a (src/main/osEncoderProbe.ts = test-encode probe cached per process + routeOsEncoder(); extract.ts cutRange precise path uses h264_mf/aac_mf, notice + cut-failed when unavailable; osEncoders 7/7, codecBackends+extract 38/38 total, typecheck ok). NOT yet verified: a real MF encode on this PC (probe never run against ffmpeg.exe; vendor ffmpeg may lack *_mf, check `ffmpeg -encoders`).
Next action: cp2b = run the probe once against vendor\ffmpeg (does it list h264_mf/hevc_mf/aac_mf?); wire probe into src/main/hardware.ts (formatTest) and make the default encoder choice (perf.ts refFromTest/budget) + export audio encoder (aac -> aac_mf) use routeLicensedEncoder; also flip the extract.ts row in codecBackends INVENTORY (line ~265) to h264_mf; then codecEncoders()/exportFormats labels, Advanced encoder picker + "Uses Windows encoder" badge + info tip, docs/CODEC-LICENSING.md, docs/benchmarks/os-encoders.md, help page, UIREVIEW queue file, report. Registry rows h264_mf/hevc_mf/aac_mf still status 'planned' (flip when wired; test/codecBackends.test.ts checks).
Failing: none (typecheck ok; osEncoders 6/6, codecBackends+perfDiagnostics 29/29)
Files in progress (uncommitted): none after this commit

# Task

Status: ready
Model: sonnet
Agents: claude
Id: CODEC-os-encoders-for-licensed-codecs
Release: 1.6.11 (owner 2026-11-12 19:40 PT)
Lane: A
Size: medium
Depends: none
Owns: src/shared/codecBackends.ts, src/shared/exportFormats.ts, src/main/encoderArgs.ts, src/main/extract.ts (encoder choice only), export setup UI labels/tooltips, docs/CODEC-LICENSING.md, docs/help (export), test/
Must-not-touch: FFmpeg build scripts, other codecs' defaults, project format

## Goal
Owner decision 2026-11-12: patent-licensed codecs (H.264, HEVC, AAC) are encoded through the operating system's encoders by default (Windows Media Foundation now: h264_mf, hevc_mf, aac_mf; macOS VideoToolbox later), and the export UI says so clearly with pros and cons. Everything else (AV1, VP9, Opus, FLAC, ProRes-free intermediates, FFV1, JPEG 2000 ...) stays on our FFmpeg build.

1. Encoder routing: for H.264/HEVC/AAC exports pick the OS encoder first. If unavailable (e.g. HEVC needs the user's "HEVC Video Extensions"), show a clear notice with alternatives (AV1/H.264) instead of silently falling back to a non-OS encoder. Keep GPU (NVENC/QSV/AMF) and software encoders for these codecs available ONLY behind an Advanced "Encoder" choice labelled for the legal review (default off in public builds; dev builds unchanged). Fix src/main/extract.ts libx264 path to follow the same routing.
2. Export UI (respect the Export Normal/Advanced sign-off notes): Normal mode just shows the format with a small "Uses Windows encoder" badge; an info tip lists pros/cons:
   - Pros: patent licence handled by the operating system; usually hardware-accelerated (fast, low CPU); very compatible files (plays everywhere).
   - Cons: fewer quality/tuning controls than our other encoders; quality varies by PC/GPU driver; HEVC needs Microsoft's HEVC extension; not available on Linux (use AV1 there).
   Advanced mode shows the encoder picker (Windows encoder / GPU / software) with the same notes.
3. Measure on 3 fixture clips (1080p talking head, 4K motion, screen recording): quality (VMAF or SSIM via our FFmpeg), speed, file size for h264_mf/hevc_mf/aac_mf vs current encoders; table in docs/benchmarks/os-encoders.md; tune MF quality/bitrate presets so "Standard/High" are comparable.
4. docs/CODEC-LICENSING.md: record the routing decision and results for the legal review (no clearance claim).
5. Tests: routing unit tests (per OS, availability, fallback notices), export of each codec through MF produces a valid file (probe), extract path no longer uses libx264. UIREVIEW of the export screens after (write the queue file). Help page update. Report planning/reports/CODEC-os-encoders-for-licensed-codecs.md, Status: done.

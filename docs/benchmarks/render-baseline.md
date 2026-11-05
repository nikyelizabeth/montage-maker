# Render benchmark baseline (ARCH-3)

Source: the app's own benchmark (Performance > Benchmark, `bench:run`), run on the isolated test instance by `planning/app/checks/arch3-bench.mjs` on 2026-11-04. Raw result: `render-baseline.json` (the app's `BenchmarkResult`, copied from `planning/app/shots/arch3-bench-result.json`).

Machine class: Intel Core i9-10900K (3.70 GHz, 20 threads), 32 GB RAM, dedicated GPU NVIDIA GeForce RTX 4080 (driver 32.0.16.1088). Class: high-end desktop with a dedicated GPU. Windows 11 Home 10.0.26300. Encoders verified on this machine: CPU x264 and NVENC.

Workload: 2-panel 720p30 montage from 60 short generated clips (2 s each) and 90 generated photos, plus a 12-second 1080p30 video conversion. Quality: standard.

| Encoder | Montage: clip preparation (ms) | Montage: compose only (ms) | Montage: final encode (ms) | Montage file (bytes) | Montage SSIM | 1080p 12 s conversion (ms) | Conversion SSIM |
|---|---|---|---|---|---|---|---|
| CPU x264 | 12,580 | 1,732 | 8,093 | 11,763,913 | 0.9926 | 6,945 | 0.9512 |
| NVENC (RTX 4080) | 24,163 | 1,719 | 5,832 | 24,113,181 | 0.9922 | 1,505 | 0.9519 |

Single run per encoder on one machine. The app's summary: NVENC finished the montage 1.4× faster than the CPU, but its file was 105% larger, and clip preparation was 1.9× slower. The conversion was 4.6× faster on NVENC, with a 13% smaller file and similar SSIM. The app's own auto-selection did not switch clip preparation to NVENC (`segmentEncoderId` is null).

## Not measured in this baseline

- Peak memory during export (not captured by the app benchmark).
- Segment cache hit/miss (not captured).
- Preview frame rate and scrub latency (need the Electron preview, not part of this benchmark).
- Keyframe-heavy fixture (not built).
- Repeated-run variance: one run per encoder only.
- Low-end and integrated-GPU machines (the 1.6.25 hardware matrix, HW-1).

These numbers are a baseline for comparison, not a performance target. Rerun at 1.6.25 (ARCH-8).

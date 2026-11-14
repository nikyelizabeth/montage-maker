# Render and parity benchmarks (ARCH-3)

Pro readiness (1.6.12 gate): `pro-readiness-1.6.12.md` (status matrix R1–R10 + evidence). Prior: `pro-readiness-1.6.9.md`. Do not claim “professional” until R1–R7 pass.

Files in this folder:
- `loudness-targets-sources.md`: MX-9 dated primary-source loudness presets (Spotify / YouTube / Apple Music / podcast / EBU R 128 / ATSC A/85) with predicted normalization notes for builders.
- `daw-1.6.6-soak.md` / `daw-1.6.6-results.json`: real-service ten-minute eight-track DSP and four-input encrypted recording CPU/memory measurements, with hardware and null-clock limits stated separately.
- `render-baseline.md` / `render-baseline.json`: export benchmark from the app's own benchmark (Performance > Benchmark), run on the isolated test instance by `planning/app/checks/arch3-bench.mjs` (after `npm run build`). Machine information is recorded in the file.
- `parity-results.md`: Preview vs export frame comparisons from `planning/app/checks/arch3-parity.mjs`, with the known differences and open items.

What is measured now: export stage timings (segments, stitch, final), conversion time, output size, SSIM against a reference, CPU and any verified hardware encoder.

What is not measured yet: peak memory, segment cache hit/miss, preview frame rate, scrub latency, keyframe-heavy fixtures, audio parity (offset and loudness).

Why it runs in the app: the headless render path (`src/main/render.ts`) cannot be loaded by the test runner, because of a TypeScript parameter property in `src/main/images.ts`. See `test/bench/renderBench.test.ts`.

Rerun: at 1.6.25 (ARCH-8) with the hardware matrix (HW-1). Results are input to the owner's GPU compositor decision; they do not authorize any compositor work.

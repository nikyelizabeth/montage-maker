# CODEX-REPORT: RESEARCH-in-app-scrub-latency-frame-cache

Agent: claude-opus
Result: done

Journey status: no journey changed. Harness/research only; no product code.

Full report: planning/reports/RESEARCH-in-app-scrub-latency-frame-cache.md. Results: docs/benchmarks/media-cache-intermediate.md section 6.

- New `npm run cache:bench -- --part scrub` (planning/app/checks/scrub-latency.mjs) measures scrub latency in the isolated app window.
- `<video>` H.264 proxy (exact proxies.ts args): new frame on screen in ~3 ms, p95 ≤ 5.1 ms at 540p and 1080p, in every pattern.
- MMFC zstd frame cache through a harness loopback server: 1080p yuv420p p95 27–32 ms; RGBA p95 47–51 ms.
- Decision: MMFC ≥ 2× better p95 backward step at 1080p? **NO** (4.9 vs 31.9 ms). Stage 2 frame cache not justified; no build tasks.
- Headroom re-run ×3 (none + 16 × `<video>`): 0 overruns/late/missing/xruns, 0 dropped frames; the 3514k "fetch failed" did not recur.
- All runs non-QUIET (indicative).

Task: ARCH-3-spec-benchmarks-parity · Result: partial

Changes:
- `docs/spec/2026-11-04-rendering-architecture.md` (new): current state with file references, Mirage coordinator target, audio mix-path migration steps 1-3 with risks, future shared compositor design marked NOT AUTHORIZED.
- `docs/spec/architecture-readiness.md` (new copy of planning/roadmap/ARCHITECTURE-READINESS.md).
- `docs/roadmap/`: copied ADDENDUM-CAPTURE, -LIVE-STUDIO, -ENGINE-ARCHITECTURE, -IMAGE-STUDIO, -HARDWARE-ADAPTIVE, -SCALE-FORMATS-AI, -IMMERSIVE-AUDIO (ADDENDUM-ARCH was already there).
- `docs/roadmap/feature-inventory.csv`: 42 new rows (ARCH-1..8, ENG-A, ENG-P, IS-1..5, LS-1..4, CC-1..10, HW-1, SC-1, FMT-1, AUD-MC, AI-P, AI-A, IMM-*, DOLBY-A/V, RES-32K, AI-SR, AI-FI). IMM-1, DOLBY-A, DOLBY-V are status f.
- `docs/ROADMAP.md`: architecture foundations section; release table updates; Live Studio 1.7.0-1.7.3, Image Studio 1.8.0-1.8.4, commercial 1.9.x.
- `docs/benchmarks/`: render-baseline.md/.json, parity-results.md, README.md.
- `test/bench/renderBench.test.ts`: placeholder (test.skip); to be deleted.

Commits: db01499 DAW 1.6.5: ARCH-3-spec-benchmarks-parity ...

Checks:
- typecheck: pass. npm test: run 2 tests 2008, pass 2007, fail 0 (run 1 exited 1 with no failing test visible; cause not identified). build: pass.

Deviations / open questions:
- Benchmark in-app, not headless (images.ts parameter property blocks the test loader). NOT measured: peak memory, cache hit/miss, preview fps, scrub, keyframe fixture.
- Preview vs export parity FAIL on P4 (video frame at 1.0 s): mean 5.07, max 255. Undiagnosed; release-blocker class.
- P3 sepia: gate pass, max 114, 2866 px over 8 (known difference).
- Audio parity not measured.

In-app checks:
- P1 PASS (mean 1.39, max 9); P2 PASS (0.997, 1); P3 PASS by gate (0.748, max 114); P4 FAIL (5.07, max 255).
- Render benchmark ran to completion (planning/app/shots/arch3-bench-result.json).

Manual checks needed:
- Decide on P4 (preview/export video frame mismatch).
- Delete test/bench/renderBench.test.ts.

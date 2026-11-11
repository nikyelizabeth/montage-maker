# CODEX-REPORT: ARCH-render-graph-and-planner

Agent: claude-opus
Result: done

Journey status: no journey changed. Design + prototype only; no product code.

Full report: planning/reports/ARCH-render-graph-and-planner.md. Design: planning/design/RENDER-ARCHITECTURE.md. ADR: planning/adr/ADR-004-render-graph.md.

- Today's export is already a content-addressed graph (segments → lanes → scene composites); the design extends it.
- Prototype (planning/app/checks/render-proto, synthetic 16-panel 1080p 20 s, every output bit-exact vs today):
  audio-only edit remux 54 ms vs 3.8 s; 4 deliverables from one compose 9.2 s vs 12.3 s; lossless master 1.37× at 600 MB/min (rejected);
  one-panel patch 1.16× (rejected); compose→encoder pipe +27 % wall / +65 % CPU (interface stays a contract, execution stays fused).
- Planner prototype 8/8 tests (copy / remux / shared / full with plain reasons).
- Build tasks queued: 3514na (picture-stream cache + remux), 3514nb (shared compose deliverables). Render service: design only.
- Not quiet, synthetic sources: build tasks re-measure on a real fixture.

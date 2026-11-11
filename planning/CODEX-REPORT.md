# CODEX-REPORT: RESEARCH-mirage-media-cache-and-intermediate

Agent: claude-opus
Result: done

Journey status: no journey changed. Research only (prototype bench scripts, benchmark doc); no product code.

Full report: planning/reports/RESEARCH-mirage-media-cache-and-intermediate.md. Results: docs/benchmarks/media-cache-intermediate.md.

Stage 1 measured with `npm run cache:bench` (new) and two multi-panel headroom cases.
- No new format is justified. Today's H.264 proxy is the cheapest multi-panel decode.
- Audio headroom is unaffected by 16-panel loads (0 overruns).
- The in-process zstd frame cache fetches frames in 4–18 ms, but the app's `<video>` scrub was not measured. Stage 2 build is therefore not queued; follow-up 3514kb measures it.
- Measured export-graph win (scale before split 3.3×, loop segments ~20× less CPU) is proposed to the manager in planning/replan/proposed-tasks/PROPOSED-export-shared-scale-and-loop-segments.md.

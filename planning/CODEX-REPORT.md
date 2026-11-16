# CODEX-REPORT: R12b-multiband

Agent: claude-opus
Result: done (full report: planning/reports/R12b-multiband.md)

Journey: Music Studio mix — a track takes a Multiband compressor; edit, undo, play (live GR) and export work end to end
(harness strip-multiband passAll at 1366x768 and 1440x900). No journey regressed.

- Native type 16 (protocol 35): 3–5 bands, Linkwitz-Riley crossovers with allpass alignment (flat sum 0.0000 dB), per-band
  threshold/ratio/attack/release/gain, look-ahead reported to PDC (engine chain latency 96 frames at 2 ms). Linear phase not
  built (latency/memory); recorded under Limits.
- Tests: dsp fixtures pass; test:rt ALL PASSED (0/1/3 workers); multibandEditor 7/7; full npm test 5450 pass / 2 fail / 8
  skip — both failures were protocol/control-count pins, fixed in the final commit and re-run 18/18; build ok.
- Follow-up: planning/queue/3712e1-UIREVIEW-R12b-multiband.md.

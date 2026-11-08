Task: QA-1.6.3 · Result: partial (the gate is NOT fully passed). Full report: planning/REPORT.md (same content at the time of the run).

Commit a97b9e1 "QA: pre-1.6.3 checks". Fixed: keyframe expression nesting (bundled ffmpeg refused 100+ keys or 20+ bezier segments; now a balanced if() tree, new test/kfExprDepth.test.ts); split exports warn that chapters are not written.
Checks: typecheck clean; full npm test 1757 tests, 1756 pass, 0 fail, 1 skipped (earlier two runs 1752/1751, no flakes); build ok.
Open: Ken Burns Preview vs export edge difference (~1% of width) and mean 3.0-3.7; keyframed clip mean 2.76-4.23 (as in K1d); performance targets for scrub and edit step missed (as in PERF); many in-app items not done (K2/PA scripts fail at selection; DPI, profiles, protected, old fixtures); KNOWN_FEATURES stamping not verified.

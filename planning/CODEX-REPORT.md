# DAW-MC2 — multicore mixer graph (EP-1)

Agent: claude-opus
Result: partial (follow-up planning/queue/3516b-DAW-MC2b-processing-threads-ui-quiet-soak.md + review 3516b1-UIREVIEW-DAW-MC2b.md)

Journey status: Music Studio playback/export unchanged — single thread by default (auto is dark until the QUIET benchmark); every existing bit-exact fixture passes at 0, 1 and 3 workers. No journey stage regressed; no new user-visible control yet.

Full report: planning/reports/DAW-MC2.md

Summary: multicore graph engine in RtEngine.h (shared per-track node function; serial push = today's engine, parallel pull = level scheduler with generation-tagged claims), GraphWorkers.h MMCSS pool, service protocol 12 `setEngineWorkers` applied at the next device open, main setting `audioengine.workers` (auto | 0..15) resolved and sent before every open. Design §8a reviewed by senior-engineer (go with changes; accepted claim-word/late-worker fix and 32-bit gen; spin timeout rejected with reason).

Tests: rt_test ALL PASSED (64-track fixture bit-identical at 1/2/3/7 workers, zero allocations on every thread, chaos late workers, whole suite at 0/1/3 workers); test:native 89 tests / 87 pass / 0 fail / 2 skipped; npm test 3940 / 3937 pass / 0 fail / 3 skipped; typecheck clean; MAP regenerated. Contaminated smoke soak 64 tracks @128: 0 misses both; cpu avg 26.7% -> 11.0% with 3 workers, peak 48.5% -> 43.2%, worst join 47 us.

Not done (in 3516b): Settings UI + help page, QUIET bench/soak and enabling auto, instrument sources inside nodes.

# CODEX-REPORT — NATIVE-builtin-fx-live-and-export-wiring (3589a)
Agent: claude-opus
Result: done

Journey: Music Studio mix without plugins — saved built-in inserts (EQ, HP, LP, compressor, limiter, gate, delay, reverb) on tracks, buses, returns and master now play live and render in the mix export, bit-identical (offline == real time). Projects without inserts: byte-identical graphs.

Full report (design, senior-engineer review, tests with real output, residual risks): planning/reports/NATIVE-builtin-fx-live-and-export-wiring.md

Tests: typecheck clean; build + build:native ok; builtinFxWiring + related 38/38; mm-rt-test new fixtures pass at 0/1/3 workers (null test max |diff| 0 at 64/128/512, limiter alignment, 0 allocations); test:pdc pass; dspEngine 1/1; audioRenderNative 16/16 incl. new real-service insert test; full npm test 4299/4303, 1 fail = pre-existing rt_test "queue stress and flood" thread-timing check (also in 3ad3d7cd).

Follow-up: planning/queue/3589aa-NATIVE-builtin-fx-master-latency-and-heavy-pool.md (master limiter look-ahead in the export, delay/reverb buffer reuse). Handoff to 3589b: unknown insert types are currently refused (sectionToGraph + availability); 3589b's reader should map them to bypassed positions.

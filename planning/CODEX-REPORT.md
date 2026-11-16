# CODEX-REPORT: R12b-ME4-bus-os

Agent: claude-opus
Result: partial (full report: planning/reports/R12b-ME4-bus-os.md)

Journey: no journey stage changed or regressed; the saturation's Oversampling choice gains 8x.
Commits: 858ac610c (cp1 bus formats + up/down-mix rules + bus graph), 771e9c1bb (cp2 oversampling cascade 1x-8x + PDC latency).
Tests: busFormat 11/11 + channelLayout 16/16; mm-dsp-test reported == measured latency 0/43/50/53 at 1/2/4/8x; full npm test 5496 tests, 5487 pass, 1 fail (insertEditor 8x pin, fixed and rerun green), 8 skip; typecheck clean; build ok; test:native 125 pass, 1 fail (CLAP editor-window geometry clap_host_test.cpp:399, plugin host does not use the changed code), 2 skip.
Follow-up: planning/queue/3713b1-R12b-ME4-oversample-dynamics.md (compressor + limiter oversampling).
